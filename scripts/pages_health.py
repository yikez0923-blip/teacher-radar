"""Check what a visitor actually receives from the public Pages URL."""
import hashlib
import json
import re
import sys
import time
from urllib.request import Request, urlopen


SITE = 'https://yikez0923-blip.github.io/teacher-radar/'


def read_public(path):
    url = SITE + path + '?verify=' + str(time.time_ns())
    request = Request(url, headers={'Cache-Control': 'no-cache', 'User-Agent': 'teacher-radar-pages-check'})
    with urlopen(request, timeout=10) as response:
        if not response.url.startswith(SITE):
            raise ValueError('Unexpected redirect')
        return response.read(10_000_000)


def matches(*, expected_version=None, status=None):
    try:
        info = json.loads(read_public('version.json'))
        if not isinstance(info, dict):
            return False
        version = info.get('version')
        if not isinstance(version, str) or not re.fullmatch(r'[0-9a-f]{14}', version):
            return False
        if expected_version is not None and version != expected_version:
            return False
        if status is not None and any(info.get(k) != v for k, v in status.items()):
            return False
        home = read_public('').decode('utf-8')
        js = f'app-{version}.js'
        css = f'app-{version}.css'
        if f'src="./{js}"' not in home or f'href="./{css}"' not in home:
            return False
        # scripts/build.mjs hashes the exact JS bytes followed by the CSS.
        return hashlib.sha256(read_public(js) + read_public(css)).hexdigest()[:14] == version
    except (OSError, ValueError) as error:
        print('暂时未能核验正式站', type(error).__name__)
        return False


def verify(version, attempts=6):
    for attempt in range(attempts):
        if matches(expected_version=version):
            print('正式站版本、首页、脚本与样式已核对', version)
            return
        if attempt + 1 < attempts:
            time.sleep(10)
    raise RuntimeError('正式站尚未通过发布核验，预期版本 ' + version)


if __name__ == '__main__':
    verify(sys.argv[1])
