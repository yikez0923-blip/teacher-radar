import unittest
from unittest.mock import patch
from lxml import html
from scripts import collect as c


class Collection(unittest.TestCase):
    def test_types(self):
        for title,kind in [('招聘教师公告','招聘'),('延长报名时间','延期'),('补充公告','补充'),('更正公告','更正'),('核减计划','取消或核减')]:
            self.assertEqual(c.category(title),kind)
        self.assertFalse(c.relevant('某某市教育局公开招聘教师拟聘人员公示'))
        self.assertTrue(c.relevant('市教育系统公开招聘中小学教师延期公告'))

    def test_links(self):
        self.assertFalse(c.valid('https://a.gov.cn.invalid/'))
        self.assertFalse(c.valid('https://user:pass@a.gov.cn/'))
        self.assertFalse(c.valid('https://user.gov.cn/?token=1234'))
        self.assertEqual(c.link('https://a.gov.cn/a/b','./doc.xls'),'https://a.gov.cn/a/doc.xls')

    def test_fields(self):
        item=('南京','市教育局','2028届高中语文教师招聘公告','https://test.gov.cn/example','2027-12-01')
        doc=html.fromstring('<article><h1>2028届高中语文教师招聘公告</h1><p>报名时间为2027年12月2日至12月8日。</p><p>2028届毕业生需取得硕士学位，学科教学（语文）。</p><p>联系人：示例</p></article>')
        with patch.object(c,'page',return_value=(doc,item[3])):
            notice,failed=c.inspect(item)
        self.assertFalse(failed)
        self.assertTrue(notice['possible'])
        self.assertTrue(notice['times'])
        self.assertNotIn('联系人',str(notice))
        rows,changes=c.merge([], [notice,notice])
        self.assertEqual(len(rows),1)
        self.assertEqual(len(changes),1)
        self.assertEqual(c.merge(rows,[]),(rows,[]))
        bad=dict(notice,partial=True,conditions=[],times=[],evidence=[])
        self.assertEqual(c.merge(rows,[bad]),(rows,[]))
        corrected=dict(notice,title='2028届高中语文教师招聘更正公告',kind='更正',url=item[3]+'/2')
        self.assertEqual(len(c.merge(rows,[corrected])[0]),2)

    def test_outage(self):
        with patch.object(c,'scan',return_value=(False,[])),patch.object(c,'write') as save:
            with self.assertRaises(RuntimeError):
                c.run()
            save.assert_not_called()
