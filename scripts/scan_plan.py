"""Decide whether a queued Actions run still needs to collect notices."""
import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from scripts.pages_health import matches

BEIJING = timezone(timedelta(hours=8))
PRIMARY = '15 4 * * *'


def plan(event, cron, last_success, now):
    if event == 'workflow_dispatch':
        return 'manual'
    current = now.astimezone(BEIJING)
    due = current.replace(hour=12, minute=15, second=0, microsecond=0)
    if current < due:
        # A delayed run from yesterday may arrive after midnight.
        due -= timedelta(days=1)
    try:
        last = datetime.fromisoformat(last_success)
        fresh = due <= last <= current
    except (TypeError, ValueError):
        fresh = False
    if fresh:
        return 'publish' if event == 'push' else 'skip'
    if event == 'push':
        return 'push-recovery'
    return 'scheduled' if cron == PRIMARY else 'scheduled-recovery'


def decide(event, cron, status, now):
    mode = plan(event, cron, status.get('lastSuccess'), now)
    if mode == 'skip' and not matches(status=status):
        print('仓库已有采集记录，但正式站未能核对，重新发布已验证数据')
        return 'publish'
    return mode


if __name__ == '__main__':
    status = json.loads(Path('data/status.json').read_text(encoding='utf-8'))
    mode = decide(os.environ['GITHUB_EVENT_NAME'], os.getenv('TRIGGER_CRON', ''),
                  status, datetime.now(BEIJING))
    with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as out:
        print('mode=' + mode, file=out)
    print('采集判定', mode, '上次成功时间', status.get('lastSuccess'))
