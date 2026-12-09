"""Tries the shortcodes of the page of the topo, then the Quickdrawn menu, in a new WordPress for trials,
like a browser filling its forms, then deletes the extension there: its uninstall.php must have erased
everything, and the deletion must be refused.
It ends without walls: start a new WordPress to run it again. The texts checked are the French ones.
Usage: sh tools/playground.sh --port=9401, then, in another terminal: python3 tests/admin.py
"""
import html
import http.cookiejar
import io
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid
import zipfile

BASE = 'http://127.0.0.1:9401'
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
jar = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
passed = failed = 0


def get(path):
    with opener.open(BASE + path) as response:
        return response.read(), response.geturl()


def post(fields, files=None, path='/wp-admin/admin-post.php', via=opener):
    boundary = uuid.uuid4().hex
    body = io.BytesIO()
    for name, value in fields.items():
        body.write(f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode())
    for name, (filename, content) in (files or {}).items():
        body.write(f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"; filename="{filename}"\r\nContent-Type: application/octet-stream\r\n\r\n'.encode())
        body.write(content + b'\r\n')
    body.write(f'--{boundary}--\r\n'.encode())
    request = urllib.request.Request(BASE + path, data=body.getvalue(), headers={'Content-Type': f'multipart/form-data; boundary={boundary}'})
    with via.open(request) as response:
        return response.read().decode(), response.geturl()


def page_text(page):
    body = re.search(r'<div class="wrap">(.*)', page, re.S).group(1)
    body = re.sub(r'<(script|style).*?</\1>', '', body, flags=re.S)
    return html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', body))).replace(' ', ' ')[:1500]


def nonce(page, action):
    return re.search(r'name="action" value="' + action + r'">.*?name="_wpnonce" value="([0-9a-f]+)"', page, re.S).group(1)


def fingerprint_of(page):
    return re.search(r'name="fingerprint" value="([0-9a-f]+)"', page).group(1)


def download_link(page, wall):
    return html.unescape(re.search(r'href="([^"]*action=quickdrawn_download[^"]*wall=' + wall + r'[^"]*)"', page).group(1)).replace(BASE, '')


def check(label, is_right, detail=''):
    global passed, failed
    if is_right:
        passed += 1
        print('  ok    ', label)
    else:
        failed += 1
        print('  FAILED', label, '|', detail[:600])


def archive(**files):
    data = io.BytesIO()
    with zipfile.ZipFile(data, 'w') as zip_file:
        for name, content in files.items():
            zip_file.writestr(name.replace('_', '.'), content)
    return data.getvalue()


def example(name):
    with open(os.path.join(ROOT, 'example', name), 'rb') as file:
        return file.read()


get('/wp-admin/')
topo = get('/wp-admin/admin.php?page=quickdrawn')[0].decode()
if 'wall=mur-au-toit' not in topo or 'wall=grand-mur' not in topo:
    sys.exit('This needs a new WordPress for trials, with its two walls: sh tools/playground.sh --port=9401')
check('menu named Quickdrawn', '{"label":"Quickdrawn","url":"' + BASE + '/wp-admin/admin.php?page=quickdrawn"' in topo)
names = re.findall(r'<strong><a href="[^"]*wall=[^"]*">([^<]*)</a>', topo)
check('walls sorted by name', len(names) >= 2 and names == sorted(names, key=str.lower), str(names))
check('unknown wall', 'Ce mur n’existe pas' in page_text(get('/wp-admin/admin.php?page=quickdrawn&wall=inconnu')[0].decode()))

# The shortcodes of the page of the topo (blueprint.json): the numbers, then, for a shortcode without its
# wall on a site with two, how to write it to an administrator, and nothing to a visitor.
topo_page = get('/?pagename=topo')[0].decode()
check('shortcodes: the numbers', 'Le grand mur a 22 lignes et 59 voies.' in topo_page)
check('shortcode without wall: the shortcodes told', '[quickdrawn lines], [quickdrawn routes], avec wall=' in html.unescape(topo_page))
visitor = urllib.request.Request(BASE + '/?pagename=topo', headers={'Cookie': 'playground_auto_login_already_happened=1'})
with urllib.request.urlopen(visitor) as response:
    visitor_page = response.read().decode()
check('shortcode without wall: nothing for a visitor', 'voies ici' in visitor_page and '[quickdrawn' not in visitor_page)

# Download: the routes.json sent, byte for byte.
check('download: the routes.json sent', get(download_link(topo, 'mur-au-toit'))[0] == example('routes.json'))

# A new wall from an archive: check, preview, save.
whole = archive(plan_json=example('plan.json'), plan_webp=example('plan.webp'), routes_json=example('routes.json'))
page, url = post({'action': 'quickdrawn_check', '_wpnonce': nonce(topo, 'quickdrawn_check'), 'wall': ''}, {'quickdrawn_file': ('Mon mur.zip', whole)})
text = page_text(page)
check('preview of a right archive', 'step=check' in url and '22 lignes, 59 voies' in text and 'mur-au-toit-2' in page, text)
check('preview: image waiting', '/quickdrawn/_pending/' in page)
fingerprint = fingerprint_of(page)
save = nonce(page, 'quickdrawn_save')
page, url = post({'action': 'quickdrawn_save', '_wpnonce': save, 'fingerprint': fingerprint, 'wall_name': 'Mur essai', 'wall_id': 'Mur essai'})
check('id refused: space and capital', 'message=bad-id' in url and 'minuscules' in page_text(page), url)
page, url = post({'action': 'quickdrawn_save', '_wpnonce': save, 'fingerprint': fingerprint, 'wall_name': 'Mur essai', 'wall_id': 'grand-mur'})
check('id refused: taken', 'message=id-taken' in url and 'grand-mur est déjà' in page_text(page), page_text(page))
page, url = post({'action': 'quickdrawn_save', '_wpnonce': save, 'fingerprint': 'autre', 'wall_name': 'Mur essai', 'wall_id': 'mur-essai'})
check('other fingerprint: refused', 'message=other-check' in url, url)
page, url = post({'action': 'quickdrawn_save', '_wpnonce': save, 'fingerprint': fingerprint, 'wall_name': 'Mur essai', 'wall_id': 'mur-essai'})
text = page_text(page)
check('new wall saved, its page', 'wall=mur-essai' in url and 'message=saved' in url and 'Mur essai mur-essai' in text and '/quickdrawn/mur-essai/plan-' in page, text)
topo = get('/wp-admin/admin.php?page=quickdrawn')[0].decode()

# The same check again: the transient is gone.
page, url = post({'action': 'quickdrawn_save', '_wpnonce': save, 'fingerprint': fingerprint, 'wall_name': 'X', 'wall_id': 'x'})
check('saving twice: refused', 'message=expired' in url, url)

# Archives that are wrong.
for label, files, expected in (
    ('not an archive', ('mur.zip', b'pas un zip'), 'n’est pas une archive .zip qui s’ouvre'),
    ('archive without image', ('mur.zip', archive(plan_json=example('plan.json'))), 'pas de plan.webp'),
    ('routes.json for a new wall', ('mur.json', example('routes.json')), 'Ce fichier ne convient pas'),
    ('routes of a newer version', ('mur.zip', archive(plan_json=example('plan.json'), plan_webp=example('plan.webp'), routes_json=example('routes.json').replace(b'"version": 1', b'"version": 2'))), 'version 2 de son format'),
    ('archive without routes, new wall', ('mur.zip', archive(plan_json=example('plan.json'), plan_webp=example('plan.webp'))), 'le mur sera affiché sans voies'),
):
    page, url = post({'action': 'quickdrawn_check', '_wpnonce': nonce(topo, 'quickdrawn_check'), 'wall': ''}, {'quickdrawn_file': files})
    check(label, expected in page_text(page), page_text(page))

page, url = post({'action': 'quickdrawn_check', '_wpnonce': nonce(topo, 'quickdrawn_check'), 'wall': 'grand-mur'}, {'quickdrawn_file': ('voies.txt', b'texte')})
check('neither .zip nor .json: back to the page of the wall', 'wall=grand-mur' in url and 'Ce fichier ne convient pas' in page_text(page), url)

# An archive without routes for a wall that has some: they are kept.
page, url = post({'action': 'quickdrawn_check', '_wpnonce': nonce(topo, 'quickdrawn_check'), 'wall': 'grand-mur'}, {'quickdrawn_file': ('mur.zip', archive(plan_json=example('plan.json'), plan_webp=example('plan.webp')))})
text = page_text(page)
check('archive without routes, wall replaced: routes kept', 'les voies du mur sont gardées' in text and '59 voies' in text and 'remplaceront le plan et les voies du mur « Grand mur »' in text, text)

# Routes sent alone, with mistakes, then right.
wrong = example('routes.json').replace(b'"color": "jaune", "name": "Premiers pas"', b'"color": "fuchsia", "name": "[Nom de la voie]"')
page, url = post({'action': 'quickdrawn_check', '_wpnonce': nonce(topo, 'quickdrawn_check'), 'wall': 'grand-mur'}, {'quickdrawn_file': ('voies.json', wrong)})
text = page_text(page)
check('wrong routes: errors told', 'Rien n’a été enregistré' in text and '« fuchsia » n’est ni une couleur' in text and 'exemple du modèle' in text, text)
page, url = post({'action': 'quickdrawn_check', '_wpnonce': nonce(topo, 'quickdrawn_check'), 'wall': 'grand-mur'}, {'quickdrawn_file': ('voies.json', example('routes.json').replace(b'"color": "bleu", "setter": "Pro"}', b'"color": "#123456", "setter": "Pro"}'))})
text = page_text(page)
check('right routes with a warning', 'La couleur #123456 n’est pas dans la palette' in text and 'Ces voies remplaceront celles du mur « Grand mur »' in text, text)
page, url = post({'action': 'quickdrawn_save', '_wpnonce': nonce(page, 'quickdrawn_save'), 'fingerprint': fingerprint_of(page)})
check('routes alone saved', 'wall=grand-mur' in url and 'message=saved' in url, url)
topo = get('/wp-admin/admin.php?page=quickdrawn')[0].decode()
check('routes alone: the file sent is the one downloaded', b'#123456' in get(download_link(topo, 'grand-mur'))[0])

# The page of a wall: its layout, its name, its id, its deletion.
topo = get('/wp-admin/admin.php?page=quickdrawn&wall=mur-essai')[0].decode()
page, url = post({'action': 'quickdrawn_rename', '_wpnonce': nonce(topo, 'quickdrawn_rename'), 'wall': 'mur-essai', 'wall_name': 'Mur <b>renommé</b>'})
text = page_text(page)
check('rename, without HTML', 'wall=mur-essai' in url and 'message=renamed' in url and 'Mur renommé mur-essai' in text and '<b>renommé' not in page, text)
check('send: file and button on the same line', re.search(r'<input type="file"[^>]*>\s*<button type="submit"[^>]*>Vérifier le fichier', topo) is not None)
check('download above the plan', topo.index('action=quickdrawn_download') < topo.index('alt="Le plan du mur"'))
check('the two Rename buttons told apart', 'aria-label="Renommer l’identifiant"' in topo)
change = nonce(topo, 'quickdrawn_change_id')
page, url = post({'action': 'quickdrawn_change_id', '_wpnonce': change, 'wall': 'mur-essai', 'wall_id': 'grand-mur'})
check('id taken: refused', 'wall=mur-essai' in url and 'grand-mur est déjà' in page_text(page), url)
page, url = post({'action': 'quickdrawn_change_id', '_wpnonce': change, 'wall': 'mur-essai', 'wall_id': 'Mur Test'})
check('id badly written: refused', 'wall=mur-essai' in url and 'message=bad-id' in url, url)
page, url = post({'action': 'quickdrawn_change_id', '_wpnonce': change, 'wall': 'mur-essai', 'wall_id': 'mur-test'})
image = re.search(r'src="' + re.escape(BASE) + r'(/wp-content/uploads/quickdrawn/mur-test/plan-[0-9a-f]{12}\.webp)"', page)
text = page_text(page)
check('id changed: page, image and routes follow', 'wall=mur-test' in url and 'L’identifiant du mur est changé' in text and 'Mur renommé mur-test' in text and image is not None and get(image.group(1))[0][:4] == b'RIFF' and '59 voies' in text, text)
check('old id: unknown wall', 'Ce mur n’existe pas' in page_text(get('/wp-admin/admin.php?page=quickdrawn&wall=mur-essai')[0].decode()))
try:
    get('/wp-content/uploads/quickdrawn/mur-essai/' + image.group(1).rsplit('/', 1)[1])
    check('old folder of images emptied', False)
except urllib.error.HTTPError as error:
    check('old folder of images emptied', error.code == 404, str(error.code))
page, url = post({'action': 'quickdrawn_delete', '_wpnonce': nonce(topo, 'quickdrawn_delete'), 'wall': 'mur-test'})
check('delete', 'message=deleted' in url and 'mur-test' not in page_text(page), page_text(page))

# A request too big for PHP: its fields are lost, the action stays in the address.
topo = get('/wp-admin/admin.php?page=quickdrawn')[0].decode()
check('action in the address of the form', 'admin-post.php?action=quickdrawn_check"' in topo)
request = urllib.request.Request(BASE + '/wp-admin/admin-post.php?action=quickdrawn_check', data=b'x' * 1000, headers={'Content-Type': 'application/octet-stream'})
with opener.open(request) as response:
    page, url = response.read().decode(), response.geturl()
check('request too big: message', 'message=too-big' in url and 'trop gros' in page_text(page), url)

# The name of the file as it was, when routes.json does not name the wall.
unnamed = example('routes.json').replace(b'"wall": "Mur au toit",', b'')
assert unnamed != example('routes.json')
page, url = post({'action': 'quickdrawn_check', '_wpnonce': nonce(topo, 'quickdrawn_check'), 'wall': ''}, {'quickdrawn_file': ('Grand mur bis.zip', archive(plan_json=example('plan.json'), plan_webp=example('plan.webp'), routes_json=unnamed))})
check('name proposed: that of the file, with its spaces', 'id="quickdrawn-new-name" name="wall_name" value="Grand mur bis"' in page and 'grand-mur-bis' in page, page_text(page))

# A wall saved by another person while a preview is open: the preview is not saved.
login = 'editor' + uuid.uuid4().hex[:6]
create = re.search(r'name="_wpnonce_create-user" value="([0-9a-f]+)"', get('/wp-admin/user-new.php')[0].decode()).group(1)
password = uuid.uuid4().hex
post({'action': 'createuser', '_wpnonce_create-user': create, 'user_login': login, 'email': login + '@example.org', 'pass1': password, 'pass2': password, 'pw_weak': 'on', 'role': 'editor', 'createuser': '1'}, path='/wp-admin/user-new.php')
other = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
other.open(BASE + '/wp-login.php').read()
other.open(urllib.request.Request(BASE + '/wp-login.php', data=urllib.parse.urlencode({'log': login, 'pwd': password, 'wp-submit': '1', 'testcookie': '1'}).encode())).read()
other_topo = other.open(BASE + '/wp-admin/admin.php?page=quickdrawn').read().decode()
check('second account logged in', login in other_topo and 'quickdrawn_check' in other_topo, page_text(other_topo))
page, url = post({'action': 'quickdrawn_check', '_wpnonce': nonce(topo, 'quickdrawn_check'), 'wall': 'mur-au-toit'}, {'quickdrawn_file': ('voies.json', example('routes.json'))})
mine, save_mine = fingerprint_of(page), nonce(page, 'quickdrawn_save')
changed_routes = example('routes.json').replace(b'"color": "bleu", "setter": "Pro"}', b'"color": "#654321", "setter": "Pro"}')
theirs_page, _ = post({'action': 'quickdrawn_check', '_wpnonce': nonce(other_topo, 'quickdrawn_check'), 'wall': 'mur-au-toit'}, {'quickdrawn_file': ('voies.json', changed_routes)}, via=other)
_, url = post({'action': 'quickdrawn_save', '_wpnonce': nonce(theirs_page, 'quickdrawn_save'), 'fingerprint': fingerprint_of(theirs_page)}, via=other)
check('the other account saves', 'message=saved' in url, url)
page, url = post({'action': 'quickdrawn_save', '_wpnonce': save_mine, 'fingerprint': mine})
check('preview of a wall changed meanwhile: refused', 'wall=mur-au-toit' in url and 'message=wall-changed' in url and 'le mur a changé' in page_text(page), url)
check('the routes of the other stay', b'#654321' in get(download_link(page, 'mur-au-toit'))[0])

# Without the token, nothing happens.
try:
    page, url = post({'action': 'quickdrawn_delete', 'wall': 'grand-mur'})
    check('without token: refused', 'grand-mur' in get('/wp-admin/admin.php?page=quickdrawn')[0].decode(), url)
except urllib.error.HTTPError as error:
    check('without token: refused', error.code in (403, 400) and 'grand-mur' in get('/wp-admin/admin.php?page=quickdrawn')[0].decode(), str(error.code))

# Deleting the extension: its uninstall.php runs, then the mu-plugin of blueprint.json refuses the deletion,
# which would erase the folder of the repository.
page, url = post({'action': 'quickdrawn_check', '_wpnonce': nonce(topo, 'quickdrawn_check'), 'wall': 'grand-mur'}, {'quickdrawn_file': ('routes.json', example('routes.json'))})
fingerprint, save = fingerprint_of(page), nonce(page, 'quickdrawn_save')
image = re.search(r'/wp-content/uploads/quickdrawn/grand-mur/plan-[0-9a-f]{12}\.webp', get('/wp-admin/admin.php?page=quickdrawn&wall=grand-mur')[0].decode()).group(0)
check('mu-plugin of protection loaded', 'quickdrawn-keep.php' in get('/wp-admin/plugins.php?plugin_status=mustuse')[0].decode())
plugins = get('/wp-admin/plugins.php')[0].decode()
get('/wp-admin/' + html.unescape(re.search(r'href="(plugins\.php\?action=deactivate&amp;plugin=quickdrawn%2Fquickdrawn\.php[^"]*)"', plugins).group(1)))
plugins = get('/wp-admin/plugins.php')[0].decode()
ajax = re.search(r'"ajax_nonce":"([0-9a-f]+)"', plugins).group(1)
request = urllib.request.Request(BASE + '/wp-admin/admin-ajax.php', data=urllib.parse.urlencode({'action': 'delete-plugin', '_ajax_nonce': ajax, 'plugin': 'quickdrawn/quickdrawn.php', 'slug': 'quickdrawn'}).encode())
try:
    answer = opener.open(request).read().decode()
except urllib.error.HTTPError as error:
    answer = error.read().decode()
check('deletion refused', 'Not deleted' in answer, answer[:300])
check('folder of the extension still there', os.path.isfile(os.path.join(ROOT, 'quickdrawn', 'quickdrawn.php')))
plugins = get('/wp-admin/plugins.php')[0].decode()
get('/wp-admin/' + html.unescape(re.search(r'href="(plugins\.php\?action=activate&amp;plugin=quickdrawn%2Fquickdrawn\.php[^"]*)"', plugins).group(1)))
topo = get('/wp-admin/admin.php?page=quickdrawn')[0].decode()
check('uninstall: no wall left', 'Aucun mur pour l’instant' in page_text(topo), page_text(topo))
page, url = post({'action': 'quickdrawn_save', '_wpnonce': save, 'fingerprint': fingerprint})
check('uninstall: check waiting erased', 'message=expired' in url, url)
try:
    get(image)
    check('uninstall: images erased', False)
except urllib.error.HTTPError as error:
    check('uninstall: images erased', error.code == 404, str(error.code))

print(f'{passed} passed, {failed} failed')
sys.exit(1 if failed else 0)
