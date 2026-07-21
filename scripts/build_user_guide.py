from __future__ import annotations

import os
import tempfile
from pathlib import Path
from zipfile import ZipFile

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
GUIDE = ROOT / "docs" / "user-guides" / "天天鲜果勤怠系统_简明使用说明.docx"
SCREENSHOTS = ROOT / "docs" / "screenshots"

FOREST = "07553F"
LEAF = "2F855A"
ORANGE = "FF7817"
PALE_ORANGE = "FFF4E5"
PALE_GREEN = "ECFDF5"
PALE_BLUE = "EFF6FF"
SLATE = "334155"
MUTED = "64748B"
GRID = "D7DEE8"
WHITE = "FFFFFF"
RED = "BE123C"
AMBER = "B45309"

PAGE_WIDTH_DXA = 9360
TABLE_INDENT_DXA = 120


def set_cell_fill(cell, color: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), color)


def set_cell_margins(cell, top=100, start=120, bottom=100, end=120) -> None:
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for name, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{name}"))
        if node is None:
            node = OxmlElement(f"w:{name}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_table_borders(table, color=GRID, size="8") -> None:
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.find(qn("w:tblBorders"))
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = borders.find(qn(f"w:{edge}"))
        if tag is None:
            tag = OxmlElement(f"w:{edge}")
            borders.append(tag)
        tag.set(qn("w:val"), "single")
        tag.set(qn("w:sz"), size)
        tag.set(qn("w:space"), "0")
        tag.set(qn("w:color"), color)


def mark_table_header(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    header = tr_pr.find(qn("w:tblHeader"))
    if header is None:
        header = OxmlElement("w:tblHeader")
        tr_pr.append(header)
    header.set(qn("w:val"), "true")


def set_table_geometry(table, widths_dxa: list[int], indent_dxa=TABLE_INDENT_DXA) -> None:
    if sum(widths_dxa) != PAGE_WIDTH_DXA:
        raise ValueError(f"Table widths must total {PAGE_WIDTH_DXA}: {widths_dxa}")
    table.autofit = False
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    tbl = table._tbl
    tbl_pr = tbl.tblPr

    tbl_w = tbl_pr.find(qn("w:tblW"))
    if tbl_w is None:
        tbl_w = OxmlElement("w:tblW")
        tbl_pr.append(tbl_w)
    tbl_w.set(qn("w:w"), str(PAGE_WIDTH_DXA))
    tbl_w.set(qn("w:type"), "dxa")

    tbl_ind = tbl_pr.find(qn("w:tblInd"))
    if tbl_ind is None:
        tbl_ind = OxmlElement("w:tblInd")
        tbl_pr.append(tbl_ind)
    tbl_ind.set(qn("w:w"), str(indent_dxa))
    tbl_ind.set(qn("w:type"), "dxa")

    layout = tbl_pr.find(qn("w:tblLayout"))
    if layout is None:
        layout = OxmlElement("w:tblLayout")
        tbl_pr.append(layout)
    layout.set(qn("w:type"), "fixed")

    grid = tbl.tblGrid
    for child in list(grid):
        grid.remove(child)
    for width in widths_dxa:
        col = OxmlElement("w:gridCol")
        col.set(qn("w:w"), str(width))
        grid.append(col)

    for row in table.rows:
        for index, cell in enumerate(row.cells):
            width = widths_dxa[index]
            cell.width = Inches(width / 1440)
            tc_w = cell._tc.get_or_add_tcPr().find(qn("w:tcW"))
            if tc_w is None:
                tc_w = OxmlElement("w:tcW")
                cell._tc.get_or_add_tcPr().append(tc_w)
            tc_w.set(qn("w:w"), str(width))
            tc_w.set(qn("w:type"), "dxa")
            set_cell_margins(cell)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def set_run_font(run, size=11, color=SLATE, bold=False, italic=False, name="Calibri") -> None:
    run.font.name = name
    run._element.get_or_add_rPr().get_or_add_rFonts().set(qn("w:ascii"), name)
    run._element.rPr.rFonts.set(qn("w:hAnsi"), name)
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
    run.font.size = Pt(size)
    run.font.color.rgb = RGBColor.from_string(color)
    run.bold = bold
    run.italic = italic


def configure_styles(doc: Document) -> None:
    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
    normal.font.size = Pt(11)
    normal.font.color.rgb = RGBColor.from_string(SLATE)
    normal.paragraph_format.space_before = Pt(0)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.25

    for name, size, before, after, color in (
        ("Heading 1", 16, 18, 10, FOREST),
        ("Heading 2", 13, 14, 7, LEAF),
        ("Heading 3", 12, 10, 5, FOREST),
    ):
        style = doc.styles[name]
        style.font.name = "Calibri"
        style._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor.from_string(color)
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True

    for name in ("List Number", "List Bullet"):
        style = doc.styles[name]
        style.font.name = "Calibri"
        style._element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")
        style.font.size = Pt(10.5)
        style.paragraph_format.left_indent = Inches(0.375)
        style.paragraph_format.first_line_indent = Inches(-0.188)
        style.paragraph_format.space_after = Pt(4)
        style.paragraph_format.line_spacing = 1.25


def add_page_field(paragraph) -> None:
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run = paragraph.add_run("第 ")
    set_run_font(run, 8.5, MUTED)
    fld_char_1 = OxmlElement("w:fldChar")
    fld_char_1.set(qn("w:fldCharType"), "begin")
    instr_text = OxmlElement("w:instrText")
    instr_text.set(qn("xml:space"), "preserve")
    instr_text.text = "PAGE"
    fld_char_2 = OxmlElement("w:fldChar")
    fld_char_2.set(qn("w:fldCharType"), "end")
    run._r.extend([fld_char_1, instr_text, fld_char_2])
    end = paragraph.add_run(" 页")
    set_run_font(end, 8.5, MUTED)


def configure_page(doc: Document) -> None:
    section = doc.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(0.72)
    section.bottom_margin = Inches(0.68)
    section.left_margin = Inches(1)
    section.right_margin = Inches(1)
    section.header_distance = Inches(0.492)
    section.footer_distance = Inches(0.492)

    header = section.header
    p = header.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_after = Pt(0)
    run = p.add_run("天天鲜果 勤怠チェックDX  |  简明图文使用说明")
    set_run_font(run, 8.5, FOREST, bold=True)

    footer = section.footer
    add_page_field(footer.paragraphs[0])


def add_title(doc: Document, text: str, subtitle: str | None = None) -> None:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(6)
    run = p.add_run(text)
    set_run_font(run, 28, FOREST, bold=True)
    if subtitle:
        p2 = doc.add_paragraph()
        p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p2.paragraph_format.space_after = Pt(18)
        set_run_font(p2.add_run(subtitle), 13, MUTED)


def add_kicker(doc: Document, text: str) -> None:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(18)
    p.paragraph_format.space_after = Pt(4)
    set_run_font(p.add_run(text), 10, ORANGE, bold=True)


def add_lead(doc: Document, text: str) -> None:
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(10)
    set_run_font(p.add_run(text), 10.5, MUTED)


def add_picture(doc: Document, path: Path, width=6.35, caption: str | None = None) -> None:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(4)
    shape = p.add_run().add_picture(str(path), width=Inches(width))
    alt_text = caption or path.stem.replace("-", " ")
    shape._inline.docPr.set("descr", alt_text)
    shape._inline.docPr.set("title", alt_text)
    if caption:
        c = doc.add_paragraph()
        c.alignment = WD_ALIGN_PARAGRAPH.CENTER
        c.paragraph_format.space_after = Pt(8)
        set_run_font(c.add_run(caption), 8.5, MUTED, italic=True)


def add_steps(doc: Document, steps: list[str]) -> None:
    for step in steps:
        p = doc.add_paragraph(style="List Number")
        set_run_font(p.add_run(step), 10.5, SLATE)


def add_bullets(doc: Document, items: list[str]) -> None:
    for item in items:
        p = doc.add_paragraph(style="List Bullet")
        set_run_font(p.add_run(item), 10.5, SLATE)


def add_callout(doc: Document, label: str, text: str, fill=PALE_GREEN, color=FOREST) -> None:
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Inches(0.083)
    p.paragraph_format.right_indent = Inches(0.083)
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(8)
    p_pr = p._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), fill)
    p_pr.append(shd)
    borders = OxmlElement("w:pBdr")
    for edge in ("top", "left", "bottom", "right"):
        border = OxmlElement(f"w:{edge}")
        border.set(qn("w:val"), "single")
        border.set(qn("w:sz"), "10")
        border.set(qn("w:space"), "5")
        border.set(qn("w:color"), color)
        borders.append(border)
    p_pr.append(borders)
    set_run_font(p.add_run(f"{label}："), 10, color, bold=True)
    set_run_font(p.add_run(text), 10, SLATE)


def add_flow_table(doc: Document, headers: list[str], details: list[str], fills: list[str]) -> None:
    if not (len(headers) == len(details) == len(fills)):
        raise ValueError("Flow table inputs must have equal lengths")
    widths = [PAGE_WIDTH_DXA // len(headers)] * len(headers)
    widths[-1] += PAGE_WIDTH_DXA - sum(widths)
    table = doc.add_table(rows=2, cols=len(headers))
    set_table_geometry(table, widths)
    set_table_borders(table)
    mark_table_header(table.rows[0])
    for index, header in enumerate(headers):
        set_cell_fill(table.cell(0, index), fills[index])
        p = table.cell(0, index).paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        set_run_font(p.add_run(header), 10, FOREST if fills[index] != "FEE2E2" else RED, bold=True)
        p2 = table.cell(1, index).paragraphs[0]
        p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
        set_run_font(p2.add_run(details[index]), 9, SLATE)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)


def add_section_heading(doc: Document, number: str, title: str, japanese: str) -> None:
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(2)
    set_run_font(p.add_run(f"{number}  ·  天天鲜果 勤怠チェックDX"), 9, ORANGE, bold=True)
    h = doc.add_paragraph(style="Heading 1")
    h.paragraph_format.space_before = Pt(2)
    set_run_font(h.add_run(f"{title} / {japanese}"), 16, FOREST, bold=True)


def extract_original_images(source: Path, output_dir: Path) -> dict[str, Path]:
    wanted = {
        "word/media/image3.png": "employees",
        "word/media/image4.png": "attendance",
        "word/media/image5.png": "attendance_row",
        "word/media/image6.png": "payroll",
        "word/media/image7.png": "annual",
        "word/media/image8.png": "upload",
    }
    result: dict[str, Path] = {}
    with ZipFile(source) as archive:
        for archive_name, label in wanted.items():
            destination = output_dir / f"{label}.png"
            destination.write_bytes(archive.read(archive_name))
            result[label] = destination
    return result


def page_break(doc: Document) -> None:
    doc.add_page_break()


def build() -> None:
    if not GUIDE.exists():
        raise FileNotFoundError(GUIDE)

    with tempfile.TemporaryDirectory(prefix="tiantian-guide-") as temp_name:
        temp_dir = Path(temp_name)
        images = extract_original_images(GUIDE, temp_dir)

        doc = Document()
        configure_styles(doc)
        configure_page(doc)

        add_kicker(doc, "老板 + 员工端 · 中文为主 · 按钮保留日文")
        add_title(doc, "天天鲜果勤怠系统", "排班、手机打卡、异常审核、计薪与年度 Excel 图文说明")
        add_picture(doc, SCREENSHOTS / "staff-entry.png", width=2.0)
        add_callout(
            doc,
            "日常顺序",
            "周排班 → 员工打卡 → 处理异常/补卡 → 老板确认计薪工时 → 月工资确认 → 年度 Excel",
            fill=PALE_ORANGE,
            color=ORANGE,
        )
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(14)
        set_run_font(p.add_run("正式网址：https://tenten-attendance-dx.vercel.app"), 10, MUTED)
        p2 = doc.add_paragraph()
        p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
        set_run_font(p2.add_run("版本：2026-07-21"), 9, MUTED)

        page_break(doc)
        add_section_heading(doc, "01", "老板注册账号与登录", "新規登録・ログイン")
        add_lead(doc, "第一次使用先注册老板账号；以后始终使用同一个邮箱和密码登录。")
        add_picture(doc, SCREENSHOTS / "login.png", caption="老板注册页：先点「新規登録」，再填写邮箱和密码")
        add_steps(doc, [
            "打开系统，点击「新規登録」。",
            "填写老板自己的邮箱，密码至少 8 位，并再次输入确认。",
            "点击下方「新規登録」；已出现在公开泄露数据库中的密码会被拒绝。",
            "以后选择「ログイン」，输入同一邮箱和密码。",
        ])
        add_callout(doc, "密码安全", "不要把密码、service_role 密钥或员工 PIN 发到聊天、截图或员工群；怀疑泄露时立即更换。")

        page_break(doc)
        add_section_heading(doc, "02", "添加员工、工资标准与员工端", "従業員・給与条件")
        add_lead(doc, "老板可以新增员工，选择小时工或正式员工，并为每人生成一次性员工端启用二维码。")
        add_picture(doc, images["employees"], caption="员工资料和工资标准：按生效月份保存历史")
        add_steps(doc, [
            "点击「新增员工 / 従業員追加」，填写员工编号和姓名。",
            "选择「小时工 / 時給」或「正式员工 / 正社員」。",
            "小时工填写个人时薪；正式员工填写固定月薪、规定月工时和加班时薪。",
            "保存后，在员工端设置区点击「生成启用二维码」。",
            "让对应员工本人扫描二维码，并设置 6 位数字 PIN；二维码过期或误发时重新生成，旧链接会失效。",
        ])
        add_callout(doc, "调薪", "以后用“添加调薪记录”并选择生效月份；旧月份仍按当时的工资标准计算。")

        page_break(doc)
        add_section_heading(doc, "03", "每周排班", "週間シフト")
        add_lead(doc, "老板通常每周排一次班。先保存草稿，检查无误后再发布；员工只会看到已发布版本。")
        add_flow_table(
            doc,
            ["员工", "周一", "周二", "周三—周日"],
            ["小薇", "09:00–18:00\n休息 60 分", "休息日", "拖动复制后再调整"],
            [PALE_GREEN, PALE_ORANGE, PALE_BLUE, "F8FAFC"],
        )
        add_steps(doc, [
            "进入「排班 / シフト」，选择周一所在的星期。",
            "在员工行和日期列中新增班次；长方形的位置代表时间。",
            "拖动班次块改变上班时间，拉左右边缘改变开始或结束时间。",
            "填写计划休息分钟；替班员工也可以临时加入当天班次。",
            "点击「保存草稿」，确认后点「发布 / 公開」。发布后再修改要重新发布。",
        ])
        add_callout(doc, "建议", "先复制常用班次，再逐人微调；不要只拖动不保存。")

        page_break(doc)
        add_section_heading(doc, "04", "员工首次启用与进入", "初回設定・従業員入口")
        add_lead(doc, "员工不使用老板邮箱。首次扫码启用后，平时从员工入口输入店铺码、员工编号和 6 位 PIN。")
        add_picture(doc, SCREENSHOTS / "staff-entry.png", width=2.15, caption="手机员工入口：水果主题，先输入店铺码")
        add_steps(doc, [
            "首次使用：扫描老板生成的二维码，设置自己的 6 位 PIN。",
            "平时打开「/staff」，输入店铺码并点「继续 / 次へ」。",
            "再输入员工编号和 PIN 登录。连续输错会短暂锁定，请联系老板。",
            "手机可保存员工入口到主屏幕，但不要把 PIN 写在二维码旁边。",
        ])

        page_break(doc)
        add_section_heading(doc, "05", "员工手机打卡", "スマホ打刻")
        add_lead(doc, "员工连接店内 WiFi 后，按当前状态依次打卡。系统记录服务器收到的真实时间，员工不能手改。")
        add_flow_table(
            doc,
            ["上班", "休息开始", "休息结束", "下班"],
            ["出勤 / 出勤", "休憩開始", "休憩終了", "退勤 / 退勤"],
            [PALE_GREEN, PALE_ORANGE, PALE_BLUE, "F3E8FF"],
        )
        add_steps(doc, [
            "上班到店并连接店内 WiFi，点「上班 / 出勤」。",
            "开始休息时点「休息开始 / 休憩開始」；回来时点「休息结束 / 休憩終了」。",
            "当天工作结束点「下班 / 退勤」。一天多段工作时可再次上班。",
            "页面会显示最后一次成功打卡；按钮重复或顺序错误会被拒绝。",
            "非店内 WiFi 会提示无法打卡。老板可在「设置 / 設定」登记当前公网 IP，或临时关闭限制。",
        ])
        add_callout(doc, "没有休息", "忙时完全没休息，就不要点休息按钮；系统按实际打卡计算休息 0 分。")

        page_break(doc)
        add_section_heading(doc, "06", "迟到、早退、漏卡与补卡", "異常確認・修正申請")
        add_lead(doc, "系统自动比较排班与实际打卡。默认超过 5 分钟才标记迟到/早退，老板可自定义分钟数。")
        add_flow_table(
            doc,
            ["自动发现", "员工申请", "老板审核", "重新计算"],
            ["迟到 / 早退 / 漏卡", "填写正确时间和原因", "批准或拒绝", "保留原打卡并叠加调整"],
            ["FEE2E2", PALE_ORANGE, PALE_BLUE, PALE_GREEN],
        )
        add_bullets(doc, [
            "异常页「異常確認」可按异常类型和处理状态筛选，也可批量确认正常情况。",
            "员工忘记打卡：在「补卡申请 / 修正申請」选择日期、事件、正确时间并写原因。",
            "老板在「补卡审核」批准时可再次修改最终时间；拒绝时填写说明。",
            "原始打卡永远不覆盖，系统另存调整记录和审核人，方便以后追查。",
            "已确认工资月份不能补卡；必须先到工资页解除确认。",
        ])

        page_break(doc)
        add_section_heading(doc, "07", "老板确认实际与计薪工时", "勤怠入力・給与時間確認")
        add_lead(doc, "员工打卡生成的实际时间是只读的；老板只调整“计薪工时”。没有员工打卡的日期仍可照纸手工录入。")
        add_picture(doc, images["attendance"], caption="考勤表采用固定宽度；右侧保存/确认按钮固定可见")
        add_picture(doc, images["attendance_row"], width=6.2)
        add_flow_table(
            doc,
            ["实际记录", "15 分钟建议", "老板确认"],
            ["09:00–18:08 = 8:08", "向下 8:00 / 向上 8:15", "填写原因后点「确认」"],
            [PALE_BLUE, PALE_ORANGE, PALE_GREEN],
        )
        add_callout(doc, "关键", "实际 8:08 始终保留；选择 8:00 或 8:15 只改变工资计算使用的时间，并保存调整历史。")

        page_break(doc)
        add_section_heading(doc, "08", "月度工资计算与锁定", "月次給与")
        add_lead(doc, "先把当月每天标成出勤、休息日或缺勤，再处理异常并确认计薪工时，最后计算工资。")
        add_picture(doc, images["payroll"], caption="月度工资：小时工与正式员工分别按个人工资标准计算")
        add_steps(doc, [
            "进入「月次給与 / 月度工资」，选择月份并点「重新计算 / 再計算」。",
            "小时工＝已确认计薪工时 × 个人时薪。",
            "正式员工＝固定月薪 + 超过规定月工时的分钟 × 固定加班时薪。",
            "需要缺勤扣款时，填写扣款金额和备注并保存。",
            "确认所有异常和计薪工时都完成后，点「确认并锁定 / 確定」。",
        ])
        add_callout(doc, "锁定保护", "锁定后考勤、打卡、补卡和工资都不能改；需要修改时先解除确认，改完重新计算并锁定。")

        page_break(doc)
        add_section_heading(doc, "09", "年度工资、工时与 Excel", "年間レポート・Excel")
        add_lead(doc, "年底按员工查看全年计薪工时和系统计算的应发工资，并下载中日双语 Excel 独立备份。")
        add_picture(doc, images["annual"], caption="年度报表只汇总已确认月份；未确认月份不会进入工资合计")
        add_steps(doc, [
            "选择年份，查看每名员工各月和全年计薪工时。",
            "查看系统已确认月份的全年应发工资。",
            "点击「下载 Excel」保存年度文件。",
            "修改历史月后要重新计算、重新锁定，再刷新年度报表。",
        ])
        add_callout(doc, "保存习惯", "建议每月工资确认后下载一次 Excel，年底再下载全年文件。系统只统计应发工资，不计算税、社保或实发工资。")

        page_break(doc)
        add_section_heading(doc, "10", "电子表格导入与常见情况", "CSV・Excel・よくある状況")
        add_lead(doc, "手机打卡上线后，纸卡和手写只作为异常补充；已有 CSV、xlsx、xls 仍可继续导入。")
        add_picture(doc, images["upload"], caption="可选导入：没有电子文件时不需要使用此页")
        add_bullets(doc, [
            "旧纸卡：在考勤页逐日手工录入，保存即视为老板确认。",
            "漏打卡：优先让员工提交补卡；紧急时老板可在审核流程中确定最终时间。",
            "一天多段工作：员工下班后可再次上班；手工录入时点击「增加时段」。",
            "员工替班：排班中临时加入；若没有排班仍打卡，系统标记“无排班上班”。",
            "页面较窄：出现浏览器横向滚动属于正常，员工姓名始终横向显示。",
        ])

        page_break(doc)
        add_section_heading(doc, "11", "容量、保存时间与安全", "容量・保存期間・安全")
        add_lead(doc, "当前项目为 Supabase Free Plan，适合约 10 名员工的小店日常使用。")
        add_flow_table(
            doc,
            ["当前数据库", "免费额度", "闲置暂停", "独立备份"],
            ["约 12 MB", "数据库 500 MB", "低活动约 7 天可能暂停\n90 天内可恢复", "每月/年底下载 Excel"],
            [PALE_GREEN, PALE_BLUE, PALE_ORANGE, "F8FAFC"],
        )
        add_bullets(doc, [
            "对约 10 名员工的文字时间记录而言，500 MB 通常足够使用很多年。",
            "Free Plan 使用很少时可能暂停；收到邮件后登录 Supabase 或正常使用系统可保持活动。",
            "数据库在线保存不等于独立备份，重要月份要下载 Excel；大版本发布前另做数据库备份。",
            "老板密码会做已泄露密码检查；员工 PIN 连续输错会暂时锁定。",
            "不要公开员工启用二维码、店铺码与 PIN；员工离职后在员工页停用。",
            "系统中的金额仅为内部确认用应发工资，劳动法、税务和社保规则请由专业人士确认。",
        ])
        add_callout(doc, "一句话记住", "先排班，再打卡；先处理异常，再确认计薪；先确认全月，再锁定工资；最后下载 Excel。", fill=PALE_ORANGE, color=ORANGE)

        GUIDE.parent.mkdir(parents=True, exist_ok=True)
        doc.save(GUIDE)
        print(GUIDE)


if __name__ == "__main__":
    build()
