# مراجعة وتحسين SEO الشامل — Al Rayan Pools
تاريخ المراجعة: 18 ديسمبر 2026
فرع الأساس: `content/premium-arabic-copy`
فرع العمل: `seo/full-site-optimization-2026-12-18`
حالة التغييرات: مراجعة عبر Pull Request فقط؛ لا دمج ولا نشر.

## نطاق المراجعة
- تمت مراجعة شجرة المستودع كاملة: 110 ملف HTML.
- يتضمن الموقع 100 عنوانًا في Sitemap: الصفحة الرئيسية، 7 صفحات إمارات، 91 صفحة خدمة، وصفحة الخصوصية.
- بقية الملفات: 7 مسارات إمارة قديمة غير مفهرسة ومحددة بـ noindex مع canonical إلى صفحات المدن الجديدة، صفحة 404، وقالبا HTML غير منشورين.
- تمت مراجعة ملفات `sitemap.xml` و`robots.txt`، والعناوين والأوصاف وH1 وCanonical وSchema وAlt Text وبنية الروابط في صفحات HTML.

## التغييرات الفعلية في هذا الفرع
1. شمل Diff عدد 78 ملف صفحة خدمة في الإمارات الست خارج دبي؛ تغيّر المحتوى فعليًا في 72 صفحة، بينما بقيت 6 ملفات دون تغييرات فعلية. نُظّف التكرار الافتتاحي، ثم خضعت الصفحات الـ72 لمراجعة تصحيحية لاستعادة التفاصيل الفنية الخاصة بكل خدمة وإعادة صياغة السياق المحلي بما يرتبط بالإمارة والخدمة، دون إعادة المقدمات المكررة حرفيًا. لم يُعدّل محتوى دبي بهذا الإجراء لأن مقدمات صفحاتها مختلفة بالفعل.
2. مراجعة FAQPage JSON-LD في صفحات دبي الأربع عشرة ومقارنته بالأسئلة الظاهرة؛ تطابق المحتوى بالفعل، لذلك لم أغيّر بيانات Schema في هذه الصفحات.
3. إضافة `scripts/validate_faq_schema.py` وربطه بسير عمل `pr9-validation.yml` للتحقق آليًا من تطابق FAQPage مع المحتوى المرئي في كل الصفحات القابلة للفهرسة ومنع عودة أي اختلاف.

## المراجعة التصحيحية للمحتوى بعد المراجعة المستقلة
- تمت مراجعة الصفحات الـ72 التي تغير محتواها فعليًا، وليس الاكتفاء بعدد الملفات المدرجة في Diff.
- أُعيدت الجمل الفنية الخاصة بكل خدمة في فقرة «وفق طبيعة العقار»، مع استبعاد الجمل غير الملائمة التي كانت تنقل اعتبارات الإنشاء والتمديدات إلى صفحات صيانة أو تنظيف أو كشف تسربات.
- صيغت فقرة «اعتبارات المشروع» لتربط خصائص الإمارة بنوع الخدمة، مع الإبقاء على أسماء المناطق بوصفها أمثلة جغرافية لا ادعاءً بوجود فرع أو تغطية تشغيلية.
- لم تتغير Meta Titles أو Meta Descriptions أو Open Graph أو Twitter metadata أو Canonical أو Service/FAQ schema structure أو روابط الاتصال أو نموذج الطلب. وُحّدت حقول `WebPage.description` و`Service.description` داخل JSON-LD مع Meta Description الحالية لإزالة أوصاف قديمة كانت تتضمن اعتبارات لا تناسب بعض الخدمات؛ لم تتغير قيمة Meta Description نفسها.

## نتائج فحص HTML وSEO
- صفحات الخدمات: 91 صفحة (13 خدمة × 7 إمارات).
- صفحات المدن: 7 صفحات، واحدة لكل إمارة.
- الصفحة الرئيسية وصفحة الخصوصية ضمن Sitemap.
- صفحات الخدمات في العينة الكاملة لها Title وMeta Description وH1 وCanonical ذاتي وبيانات Service/FAQPage منظمة.
- لم يظهر نقص في سمات Alt للصور في مراجعة ملفات HTML.
- مسارات الإمارة القديمة السبعة ليست صفحات هبوط جديدة: noindex مع canonical إلى صفحة المدينة المقابلة، ولذلك تُستثنى من Sitemap.
- قوالب `templates/` ليست صفحات منشورة ولا تُعامل كصفحات SEO.
- `robots.txt` يسمح بالصفحات العامة ويستثني ملفات العمل الداخلية، ويشير إلى Sitemap.

## توزيع الكلمات المستهدفة
تُستخدم الكلمة الرئيسية لكل خدمة على صفحة الخدمة المقابلة، مع إضافة اسم الإمارة طبيعيًا في Title/H1 والنص عندما يكون ذلك مناسبًا. لا تُكرر كل الكلمات على كل صفحة.

| مسار الخدمة | الموضوع/الكلمة الرئيسية |
|---|---|
| `pool-maintenance` | صيانة المسابح، صيانة حمامات السباحة |
| `pool-cleaning` | تنظيف المسابح، تنظيف حمامات السباحة |
| `pool-building` | بناء حمامات السباحة، تنفيذ الهيكل والعزل |
| `pool-construction` | إنشاء المسابح، مشروع إنشاء مسبح متكامل |
| `pool-design` | تصميم المسابح، تصميم مسبح فيلا |
| `leak-detection` | كشف تسربات المسابح، فحص فقد المياه |
| `pool-repair` | إصلاح حمامات السباحة، إصلاح الأعطال |
| `pool-renovation` | تجديد المسابح، ترميم حمامات السباحة |
| `filter-maintenance` | صيانة فلاتر المسابح |
| `pump-maintenance` | صيانة مضخات المسابح |
| `water-disinfection` | معالجة وتعقيم مياه المسابح |
| `equipment-supply` | توريد معدات المسابح |
| `equipment-installation` | تركيب معدات المسابح |

### منع تنافس صفحات البناء والإنشاء
- صفحة البناء: التركيز على التنفيذ الإنشائي، الهيكل، العزل، التمديدات ونقاط الفحص.
- صفحة الإنشاء: التركيز على المشروع المتكامل من دراسة الموقع والتصور إلى نطاق التنفيذ والتجهيز.
- لم تُحذف أو تُدمج أي صفحة ولم تتغير أي URL.

## بيانات Google المتاحة
آخر مراجعة Search Console المتاحة للمشروع سجلت 100 URL في Sitemap:
- 63 Submitted and indexed.
- 27 Discovered – currently not indexed.
- 10 URL is unknown to Google.
- الصفحات غير المفهرسة الـ37 كلها صفحات خدمة أو خدمة-إمارة؛ صفحات المدن السبعة مفهرسة.
- جميع نتائج الـ37 غير المفهرسة أعادت Verdict=NEUTRAL، وحقلا Robots وFetch بحالة UNSPECIFIED، دون Last Crawl. لذلك لا يوجد دليل يثبت حظر robots أو فشل جلب أو مشكلة Canonical؛ سبب عدم الفهرسة النهائي غير متاح من بيانات الفحص الحالية.

### روابط الصفحات الـ37 غير المفهرسة كما ظهرت في فحص Search Console

**Discovered – currently not indexed (27):**
- `/cities/abu-dhabi/pool-design.html`
- `/cities/sharjah/pool-design.html`
- `/cities/ras-al-khaimah/pool-design.html`
- `/cities/umm-al-quwain/pool-design.html`
- `/cities/sharjah/pool-building.html`
- `/cities/fujairah/pool-cleaning.html`
- `/cities/umm-al-quwain/pool-cleaning.html`
- `/cities/ajman/pool-repair.html`
- `/cities/abu-dhabi/leak-detection.html`
- `/cities/fujairah/leak-detection.html`
- `/cities/umm-al-quwain/leak-detection.html`
- `/cities/abu-dhabi/filter-maintenance.html`
- `/cities/sharjah/filter-maintenance.html`
- `/cities/ajman/filter-maintenance.html`
- `/cities/ras-al-khaimah/filter-maintenance.html`
- `/cities/fujairah/filter-maintenance.html`
- `/cities/ajman/pump-maintenance.html`
- `/cities/ras-al-khaimah/pump-maintenance.html`
- `/cities/fujairah/pump-maintenance.html`
- `/cities/umm-al-quwain/pump-maintenance.html`
- `/cities/dubai/water-disinfection.html`
- `/cities/fujairah/equipment-supply.html`
- `/cities/umm-al-quwain/equipment-supply.html`
- `/cities/ras-al-khaimah/equipment-installation.html`
- `/cities/ras-al-khaimah/pool-renovation.html`
- `/cities/fujairah/pool-renovation.html`
- `/cities/umm-al-quwain/pool-renovation.html`

**URL is unknown to Google (10):**
- `/cities/fujairah/pool-design.html`
- `/cities/abu-dhabi/pool-building.html`
- `/cities/ras-al-khaimah/pool-building.html`
- `/cities/fujairah/pool-building.html`
- `/cities/umm-al-quwain/pool-building.html`
- `/cities/ras-al-khaimah/pool-cleaning.html`
- `/cities/ras-al-khaimah/leak-detection.html`
- `/cities/umm-al-quwain/filter-maintenance.html`
- `/cities/sharjah/pump-maintenance.html`
- `/cities/abu-dhabi/pool-renovation.html`

لم يُطلب فهرسة جماعية؛ تُعالج الصفحات بحسب قيمتها التجارية وتميّز محتواها أولًا.
- تقرير أداء Search Console خلال الفترة المتاحة لم يعرض صفوفًا قابلة للاستخدام، لذلك لا توجد أرقام موثوقة للنقرات أو مرات الظهور أو متوسط الترتيب للكلمات الخدمية.

لا تُستخدم بيانات GA4 الناتجة عن الاختبارات الداخلية كدليل على عملاء أو نجاح تسويقي. لا يُسجل الضغط على الهاتف أو واتساب كعميل مؤكد.

## التحويلات والوظائف المحمية
لم تُغيّر هذه المراجعة رقم الهاتف أو روابط `tel:` و`wa.me` أو نموذج عرض السعر أو حقل المنطقة/الحي أو منطق رسالة واتساب أو أحداث GA4 أو إعدادات الموافقة. لم تُنشأ حملات أو حسابات إعلانية ولم تُجرَ أي تغييرات على Google Analytics أو Search Console.

## الاختبارات
تُشغّل GitHub Actions على نسخة PR المحلية فقط:
- فحص SEO والـCanonical وملفات sitemap والروابط المحلية.
- فحص صفحات الخدمات الـ91 وبيانات Service JSON-LD.
- فحص تطابق FAQPage مع الأسئلة الظاهرة.
- اختبار تدفق طلب عرض السعر وبيانات واتساب والاتصال والخصوصية.
- فحص الوصول والتصميم المتجاوب على أحجام شاشة متعددة.
- Lighthouse للموبايل والكمبيوتر وفق سير العمل الحالي.

لا تُعد أي نتيجة اختبار ناجحة إلا بعد ظهور حالة GitHub Actions النهائية على Commit الفرع.

## ما يتطلب متابعة خارج الكود
- 37 صفحة خدمة غير مفهرسة: لا تُطلب فهرستها جماعيًا قبل مراجعة كل حالة ومحتواها وأولويتها.
- لا توجد بيانات بحث كافية من Search Console لتأكيد ترتيب أو حجم طلب الكلمات.
- لا توجد بيانات كافية لعزل زيارات الاختبار عن العملاء الحقيقيين في GA4.
- يلزم متابعة أداء Google بعد النشر والمراقبة بمرور الوقت؛ لا يضمن أي تعديل ترتيبًا محددًا أو قبول الفهرسة.
