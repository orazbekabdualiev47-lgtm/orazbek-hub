#!/usr/bin/env python3
"""Orazbek Hub: dependency-free web server with SQLite storage."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse
from pathlib import Path
from http import cookies
import base64, hashlib, hmac, json, os, secrets, sqlite3, time

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
UPLOADS = ROOT / "uploads"
DB = DATA / "orazbek_hub.db"
SESSIONS = {}
MAX_BODY = 6 * 1024 * 1024

def db():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    return con

def init_db():
    DATA.mkdir(exist_ok=True); UPLOADS.mkdir(exist_ok=True)
    with db() as con:
        con.executescript("""
        CREATE TABLE IF NOT EXISTS admin(id INTEGER PRIMARY KEY, password_hash TEXT NOT NULL, salt TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS registrations(id INTEGER PRIMARY KEY AUTOINCREMENT, event TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, type TEXT, team TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, year TEXT NOT NULL, format TEXT, participants TEXT, icon TEXT DEFAULT '🏆', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS photos(id INTEGER PRIMARY KEY AUTOINCREMENT, filename TEXT NOT NULL, caption TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
        """)
        if not con.execute("SELECT 1 FROM history").fetchone():
            con.executemany("INSERT INTO history(title,year,format,participants,icon) VALUES(?,?,?,?,?)", [
              ('Hollywood Challenge','2026','Conversation Club','Студенттік командалар','🎬'),
              ('English Quest','2026','Университет квесті','5 команда','🗺️'),
              ('INGENIUM жобасы','2026','Зияткерлік турнир','Жоба мұрағаты','💡')])

def password_hash(value, salt):
    return hashlib.scrypt(value.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=1).hex()

class App(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs): super().__init__(*args, directory=str(ROOT), **kwargs)
    def log_message(self, fmt, *args): print(f"[{self.log_date_time_string()}] {fmt % args}")
    def json_body(self):
        size = int(self.headers.get('Content-Length','0'))
        if size > MAX_BODY: raise ValueError('Файл тым үлкен')
        return json.loads(self.rfile.read(size) or b'{}')
    def send_json(self, data, status=200, headers=None):
        raw=json.dumps(data,ensure_ascii=False).encode(); self.send_response(status)
        self.send_header('Content-Type','application/json; charset=utf-8'); self.send_header('Content-Length',str(len(raw)))
        for k,v in (headers or {}).items(): self.send_header(k,v)
        self.end_headers(); self.wfile.write(raw)
    def admin(self):
        jar=cookies.SimpleCookie(self.headers.get('Cookie')); token=jar.get('oh_session')
        if not token: return False
        expiry=SESSIONS.get(token.value,0)
        if expiry < time.time(): SESSIONS.pop(token.value,None); return False
        return True
    def rows(self, query, args=()):
        with db() as con: return [dict(x) for x in con.execute(query,args).fetchall()]
    def do_GET(self):
        path=urlparse(self.path).path
        if path == '/api/status':
            with db() as con: setup=bool(con.execute('SELECT 1 FROM admin').fetchone())
            return self.send_json({'ok':True,'adminConfigured':setup,'loggedIn':self.admin()})
        if path == '/api/history': return self.send_json(self.rows('SELECT * FROM history ORDER BY id DESC'))
        if path == '/api/photos': return self.send_json(self.rows("SELECT id, '/uploads/'||filename AS url, caption, created_at FROM photos ORDER BY id DESC"))
        if path == '/api/registrations':
            if not self.admin(): return self.send_json({'error':'Кіру қажет'},401)
            return self.send_json(self.rows('SELECT * FROM registrations ORDER BY id DESC'))
        return super().do_GET()
    def do_POST(self):
        path=urlparse(self.path).path
        try: data=self.json_body()
        except Exception as e: return self.send_json({'error':str(e)},400)
        if path == '/api/admin/setup':
            with db() as con:
                if con.execute('SELECT 1 FROM admin').fetchone(): return self.send_json({'error':'Әкімші бұрын орнатылған'},409)
                password=str(data.get('password',''))
                if len(password)<8: return self.send_json({'error':'Құпиясөз кемінде 8 таңба болуы керек'},400)
                salt=secrets.token_hex(16); con.execute('INSERT INTO admin(password_hash,salt) VALUES(?,?)',(password_hash(password,salt),salt))
            return self.login(password)
        if path == '/api/admin/login': return self.login(str(data.get('password','')))
        if path == '/api/admin/logout':
            jar=cookies.SimpleCookie(self.headers.get('Cookie')); token=jar.get('oh_session')
            if token: SESSIONS.pop(token.value,None)
            return self.send_json({'ok':True},headers={'Set-Cookie':'oh_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict'})
        if path == '/api/registrations':
            required=('event','name','phone')
            if not all(str(data.get(x,'')).strip() for x in required): return self.send_json({'error':'Міндетті жолдарды толтырыңыз'},400)
            with db() as con: con.execute('INSERT INTO registrations(event,name,phone,type,team) VALUES(?,?,?,?,?)',tuple(str(data.get(k,''))[:150] for k in ('event','name','phone','type','team')))
            return self.send_json({'ok':True},201)
        if path == '/api/history':
            if not self.admin(): return self.send_json({'error':'Кіру қажет'},401)
            with db() as con: con.execute('INSERT INTO history(title,year,format,participants) VALUES(?,?,?,?)',tuple(str(data.get(k,''))[:150] for k in ('title','year','format','participants')))
            return self.send_json({'ok':True},201)
        if path == '/api/photos':
            if not self.admin(): return self.send_json({'error':'Кіру қажет'},401)
            raw=str(data.get('data','')); caption=str(data.get('caption',''))[:150]
            if ',' not in raw or not raw.startswith('data:image/'): return self.send_json({'error':'Жарамсыз сурет'},400)
            meta,encoded=raw.split(',',1); ext='png' if 'png' in meta else 'jpg'; name=f"{int(time.time())}_{secrets.token_hex(4)}.{ext}"
            try: image=base64.b64decode(encoded,validate=True)
            except Exception: return self.send_json({'error':'Жарамсыз сурет'},400)
            if len(image)>5*1024*1024: return self.send_json({'error':'Сурет 5 МБ-тан аспауы керек'},400)
            (UPLOADS/name).write_bytes(image)
            with db() as con: con.execute('INSERT INTO photos(filename,caption) VALUES(?,?)',(name,caption))
            return self.send_json({'ok':True},201)
        return self.send_json({'error':'Табылмады'},404)
    def login(self,password):
        with db() as con: row=con.execute('SELECT * FROM admin LIMIT 1').fetchone()
        if not row or not hmac.compare_digest(password_hash(password,row['salt']),row['password_hash']): return self.send_json({'error':'Құпиясөз қате'},401)
        token=secrets.token_urlsafe(32); SESSIONS[token]=time.time()+86400
        return self.send_json({'ok':True},headers={'Set-Cookie':f'oh_session={token}; Path=/; Max-Age=86400; HttpOnly; SameSite=Strict'})

if __name__ == '__main__':
    init_db(); port=int(os.getenv('PORT','8080'))
    print(f'Orazbek Hub: http://localhost:{port}')
    ThreadingHTTPServer(('0.0.0.0',port),App).serve_forever()
