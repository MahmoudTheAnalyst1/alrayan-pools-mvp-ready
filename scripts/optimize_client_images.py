#!/usr/bin/env python3
"""Normalize every site img tag to the approved Al Rayan client image library."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
BASE = "images/client-library/"
ASSETS = {
    "luxury": ("hero/luxury-villa-pool.webp", "مسبح فيلا فاخر عند الغروب تحيط به أشجار النخيل"),
    "dubai_hero": ("hero/hero-dubai-villa-pool-skyline.webp", "مسبح فاخر أمام فيلا عصرية في دبي مع إطلالة على أفق المدينة"),
    "night": ("hero/night-pool.webp", "مسبح مضاء ليلاً أمام فيلا فاخرة"),
    "construction": ("services/pool_construction.webp", "فريق عمل في موقع إنشاء حوض سباحة خرساني"),
    "filtration": ("services/filtration_equipment.webp", "نظام ترشيح ومضخات وصمامات لتدوير مياه المسبح"),
    "cleaning": ("maintenance/pool_cleaning.webp", "فني ينظف سطح المسبح بشبكة التنظيف"),
    "repair": ("maintenance/pool_tile_repair.webp", "فني يعالج بلاط وتشطيب حافة المسبح"),
    "water": ("maintenance/water_quality_testing.webp", "فني يفحص جودة مياه المسبح بأدوات القياس"),
    "before_after": ("projects/pool-renovation-before-after.webp", "مقارنة قبل وبعد لتجديد مسبح: مياه خضراء ثم مياه زرقاء صافية"),
    "resort": ("projects/resort-pool.webp", "مسبح منتجع تحيط به أشجار النخيل ومقاعد الاسترخاء"),
    "waterfall": ("gallery/waterfall-pool.webp", "شلال صخري ينساب إلى مسبح محاط بالنخيل"),
    "waterfall_detail": ("gallery/waterfall-detail.webp", "شلالات حجرية بإضاءة دافئة على حافة المسبح"),
    "underwater": ("gallery/underwater-lighting.webp", "إنارة تحت الماء على جدار مسبح مكسو بالفسيفساء الزرقاء"),
}
SLUG_ASSET = {
    "pool-design": "luxury", "pool-construction": "construction", "pool-building": "construction",
    "pool-maintenance": "filtration", "filter-maintenance": "filtration",
    "pump-maintenance": "filtration", "equipment-supply": "filtration",
    "equipment-installation": "filtration", "pool-cleaning": "cleaning",
    "pool-renovation": "repair", "pool-repair": "repair", "leak-detection": "filtration",
    "water-disinfection": "water",
}
ATTR_RE = lambda name: re.compile(r"\b" + re.escape(name) + r"\s*=\s*(?:\"([^\"]*)\"|'([^']*)'|([^\s>]+))", re.I)

def attr(tag, name):
    m = ATTR_RE(name).search(tag)
    return next((x for x in m.groups() if x is not None), "") if m else ""

def set_attr(tag, name, value):
    pattern = ATTR_RE(name)
    quoted = name + '="' + value.replace('"', '&quot;') + '"'
    if pattern.search(tag):
        return pattern.sub(quoted, tag, count=1)
    return tag[:-2] + " " + quoted + "/>" if tag.rstrip().endswith("/>") else tag[:-1] + " " + quoted + ">"

def semantic_key(src, alt, page, preceding, ordinal):
    p = page.as_posix()
    low = (src + " " + alt).lower()
    if p == "index.html" and ordinal == 0: return "dubai_hero"
    if p.startswith("cities/") and p.endswith("/index.html") and ordinal == 0:
        emirate = p.split("/")[1]
        return "resort" if emirate == "abu-dhabi" else "luxury"
    if p.startswith("cities/") and p.endswith(".html"):
        slug = Path(p).stem
        if slug in SLUG_ASSET: return SLUG_ASSET[slug]
    if "before-after" in low or "قبل وبعد" in alt:
        return "before_after" if any(x in preceding for x in ('id="work"', "id='work'", 'id="projects"', "id='projects'", "المشاريع", "أعمالنا")) else "repair"
    if "waterfall-detail" in low or "تفاصيل الشلال" in alt or "شلالات حجرية" in alt: return "waterfall_detail"
    if "underwater-lighting" in low or "إنارة تحت الماء" in alt: return "underwater"
    if "waterfall-pool" in low or "شلال" in alt: return "waterfall"
    if "resort-pool" in low: return "resort"
    if "night-pool" in low or "مضاء ليلاً" in alt: return "night"
    if any(x in low for x in ("pool-design", "تصميم")): return "luxury"
    if any(x in low for x in ("pool-construction", "pool-building", "إنشاء", "بناء")): return "construction"
    if any(x in low for x in ("pool-cleaning", "تنظيف")): return "cleaning"
    if any(x in low for x in ("water-quality", "water-disinfection", "تعقيم", "جودة المياه", "يفحص جودة")): return "water"
    if any(x in low for x in ("pool-tile", "pool-renovation", "pool-repair", "تجديد", "إصلاح", "بلاط")): return "repair"
    if any(x in low for x in ("filtration", "filter", "pump", "equipment", "صيانة", "مضخات", "فلاتر", "معدات", "تسرب")): return "filtration"
    if "pool_cleaning" in low: return "cleaning"
    if "pool_construction" in low: return "construction"
    if "water_quality_testing" in low: return "water"
    if "pool_tile_repair" in low: return "repair"
    if "filtration_equipment" in low: return "filtration"
    if "luxury-villa-pool" in low: return "luxury"
    if "night-pool" in low: return "night"
    return None

def metadata_key(page, src):
    p = page.as_posix()
    if p == "index.html": return "night"
    if p.startswith("cities/") and p.endswith("/index.html"):
        return "resort" if p.split("/")[1] == "abu-dhabi" else "luxury"
    if p.startswith("cities/") and p.endswith(".html"):
        return SLUG_ASSET.get(Path(p).stem)
    low = src.lower()
    if "pool-design" in low: return "luxury"
    if "pool-construction" in low or "pool-building" in low: return "construction"
    if "pool-cleaning" in low: return "cleaning"
    if "water-quality" in low or "water-disinfection" in low: return "water"
    if "pool-renovation" in low or "pool-repair" in low: return "repair"
    if "filter" in low or "pump" in low or "equipment" in low: return "filtration"
    if "resort-pool" in low: return "resort"
    if "night-pool" in low: return "night"
    if "luxury-villa-pool" in low: return "luxury"
    return None

def main():
    changed_pages = 0
    total_imgs = 0
    unresolved = []
    for page in sorted(ROOT.rglob("*.html")):
        if ".git" in page.parts or "templates" in page.parts: continue
        original = page.read_text(encoding="utf-8")
        ordinal = 0
        def update(match):
            nonlocal ordinal, total_imgs
            tag = match.group(0)
            src, alt = attr(tag, "src"), attr(tag, "alt")
            # The header wordmark is not a service photo and must not shift photo order.
            if src == "/assets/al-rayan-logo.png":
                return tag
            before = original[max(0, match.start()-1800):match.start()].lower()
            key = semantic_key(src, alt, page.relative_to(ROOT), before, ordinal)
            ordinal += 1
            total_imgs += 1
            if not key:
                unresolved.append(f"{page.relative_to(ROOT)} :: {src}")
                return tag
            rel, manifest_alt = ASSETS[key]
            path = BASE + rel
            srcset = path + " 1x, " + BASE + rel.replace(".webp", "@2x.webp") + " 2x"
            tag = set_attr(tag, "src", path)
            tag = set_attr(tag, "srcset", srcset)
            tag = set_attr(tag, "alt", manifest_alt)
            tag = set_attr(tag, "width", "551")
            tag = set_attr(tag, "height", "230")
            old_style = attr(tag, "style")
            style_parts = [x.strip() for x in old_style.split(";") if x.strip() and not x.strip().lower().startswith(("aspect-ratio:", "object-fit:"))]
            style_parts.extend(["aspect-ratio: 551 / 230", "object-fit: cover"])
            tag = set_attr(tag, "style", "; ".join(style_parts))
            is_cover = page.relative_to(ROOT).as_posix() == "index.html" and "lux-hero-image" in tag
            tag = set_attr(tag, "loading", "eager" if is_cover else "lazy")
            tag = set_attr(tag, "decoding", "async")
            return tag
        updated = re.sub(r"<img\b[^>]*>", update, original, flags=re.I|re.S)
        def update_metadata(match):
            old_path = match.group(0)
            # Keep homepage head imagery on the approved Dubai hero, but never
            # rewrite body <picture> candidates: they must stay paired to each IMG.
            if page.relative_to(ROOT).as_posix() == "index.html":
                head_end = updated.lower().find("</head>")
                if head_end < 0 or match.start() >= head_end:
                    return old_path
                rel = ASSETS["dubai_hero"][0]
                if "@2x" in old_path:
                    rel = rel.replace(".webp", "@2x.webp")
                return BASE + rel
            prefix = updated[:match.start()]
            if prefix.rfind("<img") > prefix.rfind(">"):
                return old_path
            key = metadata_key(page.relative_to(ROOT), old_path)
            return BASE + ASSETS[key][0] if key else old_path
        updated = re.sub(r"images/(?:client-library/)?(?:hero|services|gallery|projects|maintenance)/[A-Za-z0-9_./@-]+\.(?:webp|png|avif|jpe?g)", update_metadata, updated, flags=re.I)
        if updated != original:
            page.write_text(updated, encoding="utf-8")
            changed_pages += 1
    print(f"HTML pages updated: {changed_pages}")
    print(f"IMG tags processed: {total_imgs}")
    if unresolved:
        print("UNRESOLVED IMG TAGS:")
        for item in unresolved: print(" - " + item)
        raise SystemExit(1)
    print("All IMG tags mapped to the approved manifest assets.")
if __name__ == "__main__": main()
