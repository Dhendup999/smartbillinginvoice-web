/**
 * Smart Billing & Retail POS (smartbillinginvoice.in) — 14-Language & Full RTL Engine (v4.5.3)
 * - Supports 14 languages: en, hi, bn, ne, ta, mr, ar (RTL), ur (RTL), ja, zh, es, fr, de, pt
 * - Injects clean RTL layout fixes (space-x reversal, Cairo/Noto Sans Arabic font, zero ligature breakage)
 * - Syncs language preference with Paddle Checkout locale and POS App launch links (?lang=xx)
 */
(function () {
  "use strict";

  const SITE_LANG_KEY = "sb_site_lang";
  const RTL_LANGS = new Set(["ar", "ur"]);
  const SITE_I18N = {
  "en": {
    "ann_text": "60-Day Unrestricted Free Trial • Works 100% Offline on Android, iPhone & PC • 14 Languages (RTL Ready)",
    "ann_cta": "Launch Live POS App",
    "nav_home": "Home",
    "nav_screenshots": "Screenshots",
    "nav_features": "Features",
    "nav_solutions": "Solutions",
    "nav_pricing": "Pricing",
    "nav_tools": "Free Tools",
    "nav_faq": "FAQ",
    "nav_terms": "Terms",
    "nav_privacy": "Privacy",
    "nav_refund": "Refund Policy",
    "cta_open_pos": "Open Live POS App",
    "cta_start_trial": "Start 60-Day Free Trial (Live App)",
    "cta_view_plans": "View Pro Plans ($3.99/mo)",
    "hero_pill": "100% Offline-First Retail PWA",
    "hero_pill_sub": "12 Tax Regimes • 14 Languages (Arabic & Urdu RTL)",
    "hero_h1_pre": "Fast Counter Billing & Inventory POS for",
    "hero_h1_hl": "Global Retail Shops.",
    "hero_desc": "Built for grocery stores, supermarkets, kirana shops, restaurants, hotels, pharmacies, garment stores, and retail counters. Scan barcodes in 4 modes, print 80mm thermal/Bluetooth or A4 tax receipts, switch to 0% Cash Memo mode anytime, track customer credit (Khata), lock staff permissions with PINs, and safeguard 5 to 10 years of offline billing records.",
    "stat_countries": "12 Countries",
    "stat_trial": "60-Day Trial",
    "stat_platforms": "14 Languages • RTL",
    "pricing_kicker": "Mass-Affordable Global SaaS Pricing",
    "pricing_h2": "Start Free for 60 Days. Keep Full Control of Your Data.",
    "pricing_h1": "Smart Retail POS Pricing & Plans",
    "lbl_store_id": "Your Store ID (Optional):",
    "lbl_referred_by": "Referred By Store ID:",
    "lbl_currency": "Display Currency:",
    "plan_trial": "60-Day Free Trial",
    "plan_monthly": "Monthly Pro",
    "plan_yearly": "Annual Pro",
    "btn_launch_trial": "Launch Free Trial Now →",
    "btn_sub_monthly": "Subscribe Monthly (Paddle Checkout) →",
    "btn_sub_yearly": "Subscribe Annual Pro (Paddle Checkout) →",
    "ref_kicker": "Stackable Referral Reward",
    "ref_h2": "Refer Shops & Stack Free Months Automatically",
    "ref_btn": "Copy Referral Link",
    "faq_badge": "Customer Support FAQ",
    "faq_h2": "Frequently Asked Questions",
    "nav_help": "Help Guide"
  },
  "ar": {
    "ann_text": "تجربة مجانية 60 يوماً بدون قيود • يعمل 100% بدون إنترنت على أندرويد وآيفون والكمبيوتر • 14 لغة (دعم كامل للعربية)",
    "ann_cta": "افتح التطبيق الآن",
    "nav_home": "الرئيسية",
    "nav_screenshots": "لقطات التطبيق",
    "nav_features": "المميزات",
    "nav_solutions": "القطاعات",
    "nav_pricing": "الأسعار",
    "nav_tools": "أدوات مجانية",
    "nav_faq": "الأسئلة الشائعة",
    "nav_terms": "الشروط",
    "nav_privacy": "الخصوصية",
    "nav_refund": "الاسترداد",
    "cta_open_pos": "افتح نقطة البيع",
    "cta_start_trial": "ابدأ التجربة المجانية 60 يوماً",
    "cta_view_plans": "عرض الخطط الاحترافية ($3.99/شهرياً)",
    "hero_pill": "تطبيق نقاط بيع يعمل 100% بدون إنترنت",
    "hero_pill_sub": "12 نظاماً ضريبياً • 14 لغة (دعم كامل للعربية والأردية)",
    "hero_h1_pre": "نظام فواتير ومخزون سريع لـ",
    "hero_h1_hl": "متاجر التجزئة العالمية.",
    "hero_desc": "مصمم لمتاجر البقالة والسوبرماركت والمطاعم والفنادق والصيدليات ومحلات الملابس. امسح الباركود بـ 4 طرق، اطبع إيصالات حرارية 80 مم بالبلوتوث أو فواتير A4، تتبّع الذمم الآجلة للعملاء، واحمِ بيانات متجرك لسنوات بدون إنترنت.",
    "stat_countries": "12 دولة",
    "stat_trial": "60 يوماً مجاناً",
    "stat_platforms": "14 لغة • RTL كامل",
    "pricing_kicker": "أسعار عالمية مناسبة لجميع المتاجر",
    "pricing_h2": "ابدأ مجاناً لمدة 60 يوماً مع تحكم كامل ببياناتك.",
    "pricing_h1": "خطط وأسعار Smart Retail POS",
    "lbl_store_id": "معرّف متجرك (اختياري):",
    "lbl_referred_by": "معرّف المُحيل:",
    "lbl_currency": "عملة العرض:",
    "plan_trial": "تجربة مجانية 60 يوماً",
    "plan_monthly": "الخطة الشهرية",
    "plan_yearly": "الخطة السنوية",
    "btn_launch_trial": "ابدأ التجربة المجانية الآن ←",
    "btn_sub_monthly": "اشترك شهرياً (Paddle) ←",
    "btn_sub_yearly": "اشترك سنوياً ووفّر 39% ←",
    "ref_kicker": "مكافآت الإحالة القابلة للتجميع",
    "ref_h2": "أحِل المتاجر واجمع أشهراً مجانية تلقائياً",
    "ref_btn": "نسخ رابط الإحالة",
    "faq_badge": "دعم العملاء والأسئلة الشائعة",
    "faq_h2": "الأسئلة الأكثر شيوعاً",
    "nav_help": "دليل الاستخدام"
  },
  "ur": {
    "ann_text": "60 دن کا مفت ٹرائل • اینڈرائیڈ، آئی فون اور پی سی پر 100% آف لائن • 14 زبانیں (مکمل اردو اور عربی RTL)",
    "ann_cta": "لائیو پی او ایس کھولیں",
    "nav_home": "ہوم",
    "nav_screenshots": "اسکرین شاٹس",
    "nav_features": "خصوصیات",
    "nav_solutions": "کاروبار",
    "nav_pricing": "قیمتیں",
    "nav_tools": "مفت ٹولز",
    "nav_faq": "سوالات",
    "nav_terms": "شرائط",
    "nav_privacy": "رازداری",
    "nav_refund": "ریفنڈ پالیسی",
    "cta_open_pos": "پی او ایس ایپ کھولیں",
    "cta_start_trial": "60 دن کا مفت ٹرائل شروع کریں",
    "cta_view_plans": "پرو پلانز دیکھیں ($3.99/ماہ)",
    "hero_pill": "100% آف لائن ریٹیل پی او ایس ایپ",
    "hero_pill_sub": "12 ٹیکس نظام • 14 زبانیں (اردو اور عربی RTL)",
    "hero_h1_pre": "تیز کاؤنٹر بلنگ اور اسٹاک پی او ایس برائے",
    "hero_h1_hl": "عالمی ریٹیل اسٹورز۔",
    "hero_desc": "گروسری، سپرمارکیٹ، ریسٹورنٹ، ہوٹل، فارمیسی اور کپڑوں کی دکانوں کے لیے تیار کردہ۔ 4 طریقوں سے بارکوڈ اسکین کریں، 80mm تھرمل/بلوٹوتھ یا A4 رسید پرنٹ کریں، اور گاہکوں کا ادھار کھاتہ محفوظ رکھیں۔",
    "stat_countries": "12 ممالک",
    "stat_trial": "60 دن مفت",
    "stat_platforms": "14 زبانیں • RTL",
    "pricing_kicker": "ہر دکاندار کے لیے کم ترین عالمی قیمتیں",
    "pricing_h2": "60 دن مفت شروع کریں۔ آپ کا ڈیٹا ہمیشہ آپ کے پاس۔",
    "pricing_h1": "Smart Retail POS قیمتیں اور پلانز",
    "lbl_store_id": "آپ کا اسٹور آئی ڈی (اختیاری):",
    "lbl_referred_by": "ریفرل اسٹور آئی ڈی:",
    "lbl_currency": "کرنسی منتخب کریں:",
    "plan_trial": "60 دن مفت ٹرائل",
    "plan_monthly": "ماہانہ پرو",
    "plan_yearly": "سالانہ پرو",
    "btn_launch_trial": "مفت ٹرائل ابھی شروع کریں ←",
    "btn_sub_monthly": "ماہانہ سبسکرائب کریں (Paddle) ←",
    "btn_sub_yearly": "سالانہ پرو سبسکرائب کریں (39% بچت) ←",
    "ref_kicker": "اسٹیک ایبل ریفرل انعام",
    "ref_h2": "دکانیں ریفر کریں اور خودکار مفت مہینے جمع کریں",
    "ref_btn": "ریفرل لنک کاپی کریں",
    "faq_badge": "کسٹمر سپورٹ اور سوالات",
    "faq_h2": "اکثر پوچھے جانے والے سوالات",
    "nav_help": "ہیلپ گائیڈ"
  },
  "hi": {
    "ann_text": "60 दिन का निःशुल्क ट्रायल • Android, iPhone और PC पर 100% ऑफ़लाइन • 14 भाषाएँ (RTL सपोर्ट सहित)",
    "ann_cta": "लाइव POS ऐप खोलें",
    "nav_home": "होम",
    "nav_screenshots": "स्क्रीनशॉट",
    "nav_features": "फ़ीचर्स",
    "nav_solutions": "दुकान प्रकार",
    "nav_pricing": "कीमतें",
    "nav_tools": "मुफ़्त टूल",
    "nav_faq": "सवाल-जवाब",
    "nav_terms": "नियम",
    "nav_privacy": "गोपनीयता",
    "nav_refund": "रिफ़ंड नीति",
    "cta_open_pos": "लाइव POS खोलें",
    "cta_start_trial": "60-दिन मुफ़्त ट्रायल शुरू करें",
    "cta_view_plans": "प्रो प्लान देखें (₹300/माह से)",
    "hero_pill": "100% ऑफ़लाइन-फ़र्स्ट रिटेल POS",
    "hero_pill_sub": "12 देश टैक्स सिस्टम • 14 भाषाएँ",
    "hero_h1_pre": "तेज़ काउंटर बिलिंग और स्टॉक POS",
    "hero_h1_hl": "हर रिटेल दुकान के लिए।",
    "hero_desc": "किराना, सुपरमार्केट, रेस्टोरेंट, होटल, मेडिकल स्टोर, गारमेंट्स और रिटेल काउंटर के लिए। 4-मोड बारकोड स्कैनर, 80mm थर्मल/ब्लूटूथ और A4 बिल प्रिंटिंग, 0% कैश मेमो मोड, डिजिटल खाता और 10-वर्ष ऑफ़लाइन बैकअप।",
    "stat_countries": "12 देश",
    "stat_trial": "60-दिन मुफ़्त",
    "stat_platforms": "14 भाषाएँ • RTL",
    "pricing_kicker": "किफ़ायती ग्लोबल SaaS प्राइसिंग",
    "pricing_h2": "60 दिन मुफ़्त शुरू करें। अपने डेटा पर पूरा नियंत्रण रखें।",
    "pricing_h1": "Smart Retail POS प्राइसिंग और प्लान",
    "lbl_store_id": "आपका Store ID (वैकल्पिक):",
    "lbl_referred_by": "रेफ़र करने वाले का Store ID:",
    "lbl_currency": "मुद्रा चुनें:",
    "plan_trial": "60-दिन मुफ़्त ट्रायल",
    "plan_monthly": "मासिक प्रो",
    "plan_yearly": "वार्षिक प्रो",
    "btn_launch_trial": "मुफ़्त ट्रायल शुरू करें →",
    "btn_sub_monthly": "मासिक सब्सक्राइब करें (Paddle) →",
    "btn_sub_yearly": "वार्षिक प्रो लें (39% बचत) →",
    "ref_kicker": "स्टैकेबल रेफ़रल इनाम",
    "ref_h2": "दुकानों को रेफ़र करें और मुफ़्त महीने स्वतः जोड़ें",
    "ref_btn": "रेफ़रल लिंक कॉपी करें",
    "faq_badge": "ग्राहक सहायता FAQ",
    "faq_h2": "अक्सर पूछे जाने वाले प्रश्न",
    "nav_help": "हेल्प गाइड"
  },
  "bn": {
    "ann_text": "৬০ দিনের ফ্রি ট্রায়াল • Android, iPhone ও PC-তে ১০০% অফলাইন • ১৪টি ভাষা (RTL সহ)",
    "ann_cta": "লাইভ POS অ্যাপ খুলুন",
    "nav_home": "হোম",
    "nav_screenshots": "স্ক্রিনশট",
    "nav_features": "ফিচারসমূহ",
    "nav_solutions": "সমাধান",
    "nav_pricing": "মূল্য তালিকা",
    "nav_tools": "ফ্রি টুলস",
    "nav_faq": "প্রশ্নোত্তর",
    "nav_terms": "শর্তাবলী",
    "nav_privacy": "গোপনীয়তা",
    "nav_refund": "রিফান্ড নীতি",
    "cta_open_pos": "লাইভ POS খুলুন",
    "cta_start_trial": "৬০ দিনের ফ্রি ট্রায়াল শুরু করুন",
    "cta_view_plans": "প্রো প্ল্যান দেখুন",
    "hero_pill": "১০০% অফলাইন রিটেইল POS PWA",
    "hero_pill_sub": "১২ দেশের ট্যাক্স • ১৪টি ভাষা",
    "hero_h1_pre": "দ্রুত কাউন্টার বিলিং ও স্টক POS",
    "hero_h1_hl": "সব রিটেইল দোকানের জন্য।",
    "hero_desc": "মুদি দোকান, সুপারমার্কেট, রেস্টুরেন্ট, হোটেল, ফার্মেসি ও গার্মেন্টস কাউন্টারের জন্য তৈরি। ৪-মোড বারকোড স্ক্যান, ৮০মিমি ব্লুটুথ থার্মাল বা A4 প্রিন্ট, ০% ক্যাশ মেমো ও ডিজিটাল বাকি খাতা।",
    "stat_countries": "১২টি দেশ",
    "stat_trial": "৬০ দিন ফ্রি",
    "stat_platforms": "১৪টি ভাষা • RTL",
    "pricing_kicker": "সাশ্রয়ী গ্লোবাল মূল্য পরিকল্পনা",
    "pricing_h2": "৬০ দিন বিনামূল্যে ব্যবহার করুন। আপনার ডেটা আপনার নিয়ন্ত্রণে।",
    "pricing_h1": "Smart Retail POS মূল্য ও প্ল্যান",
    "lbl_store_id": "আপনার Store ID (ঐচ্ছিক):",
    "lbl_referred_by": "রেফারেল Store ID:",
    "lbl_currency": "মুদ্রা নির্বাচন:",
    "plan_trial": "৬০ দিন ফ্রি ট্রায়াল",
    "plan_monthly": "মাসিক প্রো",
    "plan_yearly": "বার্ষিক প্রো",
    "btn_launch_trial": "ফ্রি ট্রায়াল শুরু করুন →",
    "btn_sub_monthly": "মাসিক সাবস্ক্রাইব (Paddle) →",
    "btn_sub_yearly": "বার্ষিক প্রো (৩৯% সাশ্রয়) →",
    "ref_kicker": "স্ট্যাকেবল রেফারেল পুরস্কার",
    "ref_h2": "দোকান রেফার করুন এবং স্বয়ংক্রিয় ফ্রি মাস জমান",
    "ref_btn": "রেফারেল লিংক কপি করুন",
    "faq_badge": "গ্রাহক সহায়তা প্রশ্নোত্তর",
    "faq_h2": "সাধারণ জিজ্ঞাসাসমূহ",
    "nav_help": "হেল্প গাইড"
  },
  "ne": {
    "ann_text": "६० दिनको निःशुल्क ट्रायल • Android, iPhone र PC मा १००% अफलाइन • १४ भाषाहरू",
    "ann_cta": "लाइभ POS एप खोल्नुहोस्",
    "nav_home": "होम",
    "nav_screenshots": "स्क्रिनसट",
    "nav_features": "विशेषताहरू",
    "nav_solutions": "व्यवसाय",
    "nav_pricing": "मूल्य",
    "nav_tools": "निःशुल्क टूल",
    "nav_faq": "प्रश्नोत्तर",
    "nav_terms": "सर्तहरू",
    "nav_privacy": "गोपनीयता",
    "nav_refund": "रिफन्ड नीति",
    "cta_open_pos": "लाइभ POS खोल्नुहोस्",
    "cta_start_trial": "६०-दिन निःशुल्क ट्रायल सुरु गर्नुहोस्",
    "cta_view_plans": "प्रो प्लान हेर्नुहोस्",
    "hero_pill": "१००% अफलाइन रिटेल POS एप",
    "hero_pill_sub": "१२ देश कर प्रणाली • १४ भाषाहरू",
    "hero_h1_pre": "छिटो काउन्टर बिलिङ र स्टक POS",
    "hero_h1_hl": "आधुनिक रिटेल पसलका लागि।",
    "hero_desc": "किराना, सुपरमार्केट, रेस्टुरेन्ट, होटल, फार्मेसी र कपडा पसलका लागि। ४-मोड बारकोड स्क्यानर, ८०mm थर्मल/ब्लुटुथ र A4 प्रिन्ट, PAN/VAT बिल, उधारो खाता र १०-वर्ष अफलाइन ब्याकअप।",
    "stat_countries": "१२ देश",
    "stat_trial": "६० दिन निःशुल्क",
    "stat_platforms": "१४ भाषा • RTL",
    "pricing_kicker": "सुलभ ग्लोबल SaaS मूल्य",
    "pricing_h2": "६० दिन निःशुल्क चलाउनुहोस्। डेटा सधैं तपाईंकै नियन्त्रणमा।",
    "pricing_h1": "Smart Retail POS मूल्य र प्लानहरू",
    "lbl_store_id": "तपाईंको Store ID (ऐच्छिक):",
    "lbl_referred_by": "रेफरल Store ID:",
    "lbl_currency": "मुद्रा छान्नुहोस्:",
    "plan_trial": "६०-दिन निःशुल्क ट्रायल",
    "plan_monthly": "मासिक प्रो",
    "plan_yearly": "वार्षिक प्रो",
    "btn_launch_trial": "निःशुल्क ट्रायल सुरु गर्नुहोस् →",
    "btn_sub_monthly": "मासिक सदस्यता लिनुहोस् →",
    "btn_sub_yearly": "वार्षिक प्रो लिनुहोस् (३९% बचत) →",
    "ref_kicker": "स्ट्याकेबल रेफरल पुरस्कार",
    "ref_h2": "पसलहरू रेफर गर्नुहोस् र निःशुल्क महिनाहरू थप्नुहोस्",
    "ref_btn": "रेफरल लिंक कपी गर्नुहोस्",
    "faq_badge": "ग्राहक सहयोग प्रश्नोत्तर",
    "faq_h2": "धेरै सोधिने प्रश्नहरू",
    "nav_help": "हेल्प गाइड"
  },
  "ta": {
    "ann_text": "60 நாட்கள் இலவச சோதனை • Android, iPhone & PC-இல் 100% ஆஃப்லைன் • 14 மொழிகள்",
    "ann_cta": "நேரடி POS திற",
    "nav_home": "முகப்பு",
    "nav_screenshots": "திரைப்படங்கள்",
    "nav_features": "அம்சங்கள்",
    "nav_solutions": "தீர்வுகள்",
    "nav_pricing": "விலை",
    "nav_tools": "இலவச கருவிகள்",
    "nav_faq": "கேள்விகள்",
    "nav_terms": "விதிகள்",
    "nav_privacy": "தனியுரிமை",
    "nav_refund": "பணம் திரும்பப் பெறுதல்",
    "cta_open_pos": "POS ஆப் திற",
    "cta_start_trial": "60-நாள் இலவச சோதனையைத் தொடங்கு",
    "cta_view_plans": "ப்ரோ திட்டங்களைப் பார்",
    "hero_pill": "100% ஆஃப்லைன் ரீடெயில் POS",
    "hero_pill_sub": "12 நாடுகள் • 14 மொழிகள்",
    "hero_h1_pre": "வேகமான கவுண்டர் பில்லிங் & ஸ்டாக் POS",
    "hero_h1_hl": "அனைத்து கடைகளுக்கும்.",
    "hero_desc": "மளிகை, சூப்பர்மார்க்கெட், உணவகம், ஹோட்டல், மருந்தகம் மற்றும் துணிக்கடைகளுக்கான ஆஃப்லைன் பில்லிங் ஆப். 80mm ப்ளூடூத் பிரிண்ட், பார்கோடு ஸ்கேன் மற்றும் கடன் கணக்கு.",
    "stat_countries": "12 நாடுகள்",
    "stat_trial": "60 நாள் இலவசம்",
    "stat_platforms": "14 மொழிகள்",
    "pricing_kicker": "மலிவு விலை SaaS திட்டங்கள்",
    "pricing_h2": "60 நாட்கள் இலவசமாகத் தொடங்குங்கள்.",
    "pricing_h1": "Smart Retail POS விலை & திட்டங்கள்",
    "lbl_store_id": "உங்கள் Store ID (விருப்பம்):",
    "lbl_referred_by": "பரிந்துரை Store ID:",
    "lbl_currency": "நாணயம்:",
    "plan_trial": "60-நாள் இலவச சோதனை",
    "plan_monthly": "மாதாந்திர ப்ரோ",
    "plan_yearly": "வருடாந்திர ப்ரோ",
    "btn_launch_trial": "இலவச சோதனையைத் தொடங்கு →",
    "btn_sub_monthly": "மாதாந்திர சந்தா (Paddle) →",
    "btn_sub_yearly": "வருடாந்திர ப்ரோ (39% சேமிப்பு) →",
    "ref_kicker": "பரிந்துரை வெகுமதி",
    "ref_h2": "கடைகளைப் பரிந்துரைத்து இலவச மாதங்களைச் சேருங்கள்",
    "ref_btn": "லிங்க் நகலெடு",
    "faq_badge": "வாடிக்கையாளர் ஆதரவு FAQ",
    "faq_h2": "அடிக்கடி கேட்கப்படும் கேள்விகள்",
    "nav_help": "உதவி வழிகாட்டி"
  },
  "mr": {
    "ann_text": "60 दिवसांची मोफत चाचणी • Android, iPhone आणि PC वर 100% ऑफलाइन • 14 भाषा",
    "ann_cta": "लाइव्ह POS उघडा",
    "nav_home": "होम",
    "nav_screenshots": "स्क्रीनशॉट्स",
    "nav_features": "वैशिष्ट्ये",
    "nav_solutions": "व्यवसाय",
    "nav_pricing": "किंमती",
    "nav_tools": "मोफत साधने",
    "nav_faq": "प्रश्नोत्तरे",
    "nav_terms": "अटी",
    "nav_privacy": "गोपनीयता",
    "nav_refund": "परतावा धोरण",
    "cta_open_pos": "लाइव्ह POS उघडा",
    "cta_start_trial": "60-दिवस मोफत चाचणी सुरू करा",
    "cta_view_plans": "प्रो प्लॅन पहा",
    "hero_pill": "100% ऑफलाइन रिटेल POS PWA",
    "hero_pill_sub": "12 देश कर प्रणाली • 14 भाषा",
    "hero_h1_pre": "वेगवान काउंटर बिलिंग आणि साठा POS",
    "hero_h1_hl": "सर्व रिटेल दुकानांसाठी.",
    "hero_desc": "किराणा, सुपरमार्केट, रेस्टॉरंट, हॉटेल, मेडिकल आणि कपड्यांच्या दुकानांसाठी बनवलेले। 4-मोड बारकोड स्कॅनर, 80mm थर्मल/ब्लूटूथ प्रिंट आणि डिजिटल उधारी खाते.",
    "stat_countries": "12 देश",
    "stat_trial": "60 दिवस मोफत",
    "stat_platforms": "14 भाषा • RTL",
    "pricing_kicker": "परवडणारी जागतिक किंमत",
    "pricing_h2": "60 दिवस मोफत वापरा. तुमच्या डेटावर पूर्ण नियंत्रण ठेवा.",
    "pricing_h1": "Smart Retail POS किंमती व प्लॅन",
    "lbl_store_id": "तुमचा Store ID (ऐच्छिक):",
    "lbl_referred_by": "रेफरल Store ID:",
    "lbl_currency": "चलन निवडा:",
    "plan_trial": "60-दिवस मोफत चाचणी",
    "plan_monthly": "मासिक प्रो",
    "plan_yearly": "वार्षिक प्रो",
    "btn_launch_trial": "मोफत चाचणी सुरू करा →",
    "btn_sub_monthly": "मासिक सदस्यता घ्या (Paddle) →",
    "btn_sub_yearly": "वार्षिक प्रो घ्या (39% बचत) →",
    "ref_kicker": "स्टॅकेबल रेफरल बक्षीस",
    "ref_h2": "दुकाने रेफर करा आणि मोफत महिने आपोआप मिळवा",
    "ref_btn": "रेफरल लिंक कॉपी करा",
    "faq_badge": "ग्राहक सहाय्य FAQ",
    "faq_h2": "नेहमी विचारले जाणारे प्रश्न",
    "nav_help": "हेल्प गाईड"
  },
  "ja": {
    "ann_text": "60日間無料トライアル • Android・iPhone・PCで100%オフライン動作 • 14言語対応",
    "ann_cta": "POSアプリを起動",
    "nav_home": "ホーム",
    "nav_screenshots": "画面紹介",
    "nav_features": "機能",
    "nav_solutions": "業種別",
    "nav_pricing": "料金",
    "nav_tools": "無料ツール",
    "nav_faq": "よくある質問",
    "nav_terms": "利用規約",
    "nav_privacy": "プライバシー",
    "nav_refund": "返金ポリシー",
    "cta_open_pos": "POSアプリを開く",
    "cta_start_trial": "60日間無料トライアルを開始",
    "cta_view_plans": "プロプランを見る ($3.99/月)",
    "hero_pill": "100%オフライン対応リテールPOS",
    "hero_pill_sub": "12カ国税制 • 14言語対応",
    "hero_h1_pre": "高速レジ会計・在庫管理POS",
    "hero_h1_hl": "世界中の小売店舗へ。",
    "hero_desc": "食料品店、スーパー、飲食店、ホテル、薬局、アパレル店舗向けに設計。4モードバーコード読取、80mmサーマル/Bluetooth印刷、A4適格請求書、掛売管理、オフラインデータ保管に対応。",
    "stat_countries": "12カ国対応",
    "stat_trial": "60日間無料",
    "stat_platforms": "14言語 • RTL対応",
    "pricing_kicker": "手頃なグローバル料金プラン",
    "pricing_h2": "60日間無料でスタート。データは常にあなたの管理下に。",
    "pricing_h1": "Smart Retail POS 料金プラン",
    "lbl_store_id": "ストアID（任意）:",
    "lbl_referred_by": "紹介元ストアID:",
    "lbl_currency": "表示通貨:",
    "plan_trial": "60日間無料トライアル",
    "plan_monthly": "月額プロ",
    "plan_yearly": "年額プロ",
    "btn_launch_trial": "無料トライアルを開始 →",
    "btn_sub_monthly": "月額プランを申し込む (Paddle) →",
    "btn_sub_yearly": "年額プランを申し込む (39%オフ) →",
    "ref_kicker": "紹介特典プログラム",
    "ref_h2": "店舗を紹介して無料利用期間を自動追加",
    "ref_btn": "紹介リンクをコピー",
    "faq_badge": "カスタマーサポート FAQ",
    "faq_h2": "よくあるご質問",
    "nav_help": "使い方ガイド"
  },
  "zh": {
    "ann_text": "60 天免费试用 • Android、iPhone 和电脑 100% 离线运行 • 支持 14 种语言",
    "ann_cta": "打开在线 POS",
    "nav_home": "首页",
    "nav_screenshots": "界面截图",
    "nav_features": "功能亮点",
    "nav_solutions": "行业方案",
    "nav_pricing": "价格方案",
    "nav_tools": "免费工具",
    "nav_faq": "常见问题",
    "nav_terms": "服务条款",
    "nav_privacy": "隐私政策",
    "nav_refund": "退款政策",
    "cta_open_pos": "打开 POS 应用",
    "cta_start_trial": "立即免费试用 60 天",
    "cta_view_plans": "查看专业版 ($3.99/月)",
    "hero_pill": "100% 离线优先零售 POS",
    "hero_pill_sub": "12 国税制 • 14 种语言",
    "hero_h1_pre": "高速收银与库存管理 POS，专为",
    "hero_h1_hl": "全球零售门店打造。",
    "hero_desc": "适用于杂货店、超市、餐厅、酒店、药房、服装店及各类零售柜台。支持 4 模式扫码、80mm 蓝牙热敏小票与 A4 发票打印、客户赊账管理及多年离线数据备份。",
    "stat_countries": "12 个国家",
    "stat_trial": "60 天免费",
    "stat_platforms": "14 种语言",
    "pricing_kicker": "高性价比全球 SaaS 定价",
    "pricing_h2": "免费试用 60 天，您的数据永远归您所有。",
    "pricing_h1": "Smart Retail POS 价格与方案",
    "lbl_store_id": "门店激活 ID（可选）:",
    "lbl_referred_by": "推荐人门店 ID:",
    "lbl_currency": "显示币种:",
    "plan_trial": "60 天免费试用",
    "plan_monthly": "月付专业版",
    "plan_yearly": "年付专业版",
    "btn_launch_trial": "开始免费试用 →",
    "btn_sub_monthly": "订阅月付版 (Paddle) →",
    "btn_sub_yearly": "订阅年付版（省 39%）→",
    "ref_kicker": "可叠加推荐奖励",
    "ref_h2": "推荐门店注册，自动叠加免费使用天数",
    "ref_btn": "复制推荐链接",
    "faq_badge": "客户支持常见问题",
    "faq_h2": "常见问题解答",
    "nav_help": "使用指南"
  },
  "es": {
    "ann_text": "Prueba gratuita de 60 días • 100% sin conexión en Android, iPhone y PC • 14 idiomas",
    "ann_cta": "Abrir POS en vivo",
    "nav_home": "Inicio",
    "nav_screenshots": "Capturas",
    "nav_features": "Funciones",
    "nav_solutions": "Sectores",
    "nav_pricing": "Precios",
    "nav_tools": "Herramientas",
    "nav_faq": "Preguntas",
    "nav_terms": "Términos",
    "nav_privacy": "Privacidad",
    "nav_refund": "Reembolsos",
    "cta_open_pos": "Abrir App POS",
    "cta_start_trial": "Comenzar prueba gratis de 60 días",
    "cta_view_plans": "Ver planes Pro ($3.99/mes)",
    "hero_pill": "POS Minorista 100% Sin Conexión",
    "hero_pill_sub": "12 Regímenes Fiscales • 14 Idiomas",
    "hero_h1_pre": "Facturación Rápida e Inventario POS para",
    "hero_h1_hl": "Comercios Globales.",
    "hero_desc": "Diseñado para supermercados, tiendas de barrio, restaurantes, hoteles, farmacias y tiendas de ropa. Escanea códigos de barras en 4 modos, imprime recibos térmicos de 80 mm por Bluetooth o A4 y gestiona crédito de clientes sin internet.",
    "stat_countries": "12 Países",
    "stat_trial": "60 Días Gratis",
    "stat_platforms": "14 Idiomas • RTL",
    "pricing_kicker": "Precios SaaS Globales Accesibles",
    "pricing_h2": "Empieza gratis 60 días. Control total sobre tus datos.",
    "pricing_h1": "Planes y Precios de Smart Retail POS",
    "lbl_store_id": "Tu Store ID (Opcional):",
    "lbl_referred_by": "Referido por Store ID:",
    "lbl_currency": "Moneda:",
    "plan_trial": "Prueba Gratis 60 Días",
    "plan_monthly": "Mensual Pro",
    "plan_yearly": "Anual Pro",
    "btn_launch_trial": "Iniciar Prueba Gratis →",
    "btn_sub_monthly": "Suscribirse Mensual (Paddle) →",
    "btn_sub_yearly": "Suscribirse Anual (Ahorra 39%) →",
    "ref_kicker": "Recompensa Acumulable por Referidos",
    "ref_h2": "Refiere Tiendas y Acumula Meses Gratis Automáticamente",
    "ref_btn": "Copiar Enlace",
    "faq_badge": "Soporte y Preguntas Frecuentes",
    "faq_h2": "Preguntas Frecuentes",
    "nav_help": "Guía de Ayuda"
  },
  "fr": {
    "ann_text": "Essai gratuit de 60 jours • 100% hors ligne sur Android, iPhone & PC • 14 langues",
    "ann_cta": "Lancer la caisse POS",
    "nav_home": "Accueil",
    "nav_screenshots": "Captures",
    "nav_features": "Fonctions",
    "nav_solutions": "Secteurs",
    "nav_pricing": "Tarifs",
    "nav_tools": "Outils Gratuits",
    "nav_faq": "FAQ",
    "nav_terms": "CGU",
    "nav_privacy": "Confidentialité",
    "nav_refund": "Remboursement",
    "cta_open_pos": "Ouvrir l'App POS",
    "cta_start_trial": "Démarrer l'essai gratuit de 60 jours",
    "cta_view_plans": "Voir les tarifs Pro ($3.99/mois)",
    "hero_pill": "Caisse POS 100% Hors Ligne",
    "hero_pill_sub": "12 Régimes Fiscaux • 14 Langues",
    "hero_h1_pre": "Caisse Rapide et Stock POS pour",
    "hero_h1_hl": "Commerces du Monde Entier.",
    "hero_desc": "Conçu pour épiceries, supermarchés, restaurants, hôtels, pharmacies et boutiques. Scannez les codes-barres en 4 modes, imprimez tickets thermiques 80 mm Bluetooth ou factures A4 et suivez le crédit client hors ligne.",
    "stat_countries": "12 Pays",
    "stat_trial": "60 Jours Gratuits",
    "stat_platforms": "14 Langues • RTL",
    "pricing_kicker": "Tarification SaaS Accessible",
    "pricing_h2": "Essayez gratuitement 60 jours. Vos données vous appartiennent.",
    "pricing_h1": "Tarifs & Forfaits Smart Retail POS",
    "lbl_store_id": "Votre Store ID (Optionnel) :",
    "lbl_referred_by": "Parrainé par Store ID :",
    "lbl_currency": "Devise :",
    "plan_trial": "Essai Gratuit 60 Jours",
    "plan_monthly": "Pro Mensuel",
    "plan_yearly": "Pro Annuel",
    "btn_launch_trial": "Lancer l'Essai Gratuit →",
    "btn_sub_monthly": "S'abonner au Mois (Paddle) →",
    "btn_sub_yearly": "S'abonner à l'Année (-39%) →",
    "ref_kicker": "Parrainage Cumulable",
    "ref_h2": "Parrainez des Boutiques et Cumulez des Mois Gratuits",
    "ref_btn": "Copier le Lien",
    "faq_badge": "Support Client & FAQ",
    "faq_h2": "Questions Fréquentes",
    "nav_help": "Guide d'Aide"
  },
  "de": {
    "ann_text": "60 Tage kostenlos testen • 100% offline auf Android, iPhone & PC • 14 Sprachen",
    "ann_cta": "Live-POS starten",
    "nav_home": "Start",
    "nav_screenshots": "Screenshots",
    "nav_features": "Funktionen",
    "nav_solutions": "Branchen",
    "nav_pricing": "Preise",
    "nav_tools": "Gratis-Tools",
    "nav_faq": "FAQ",
    "nav_terms": "AGB",
    "nav_privacy": "Datenschutz",
    "nav_refund": "Erstattung",
    "cta_open_pos": "Live-POS öffnen",
    "cta_start_trial": "60 Tage kostenlos testen",
    "cta_view_plans": "Pro-Tarife ansehen ($3.99/Monat)",
    "hero_pill": "100% Offline-Kassensystem (PWA)",
    "hero_pill_sub": "12 Steuersysteme • 14 Sprachen",
    "hero_h1_pre": "Schnelle Kassen- & Lager-POS für",
    "hero_h1_hl": "Einzelhandelsgeschäfte weltweit.",
    "hero_desc": "Für Supermärkte, Restaurants, Hotels, Apotheken, Modegeschäfte und Ladentheken. 4-Modi-Barcodescanner, 80-mm-Thermodruck per Bluetooth oder A4-Rechnungen, Kundenkonten und 10-Jahres-Offline-Tresor.",
    "stat_countries": "12 Länder",
    "stat_trial": "60 Tage Gratis",
    "stat_platforms": "14 Sprachen • RTL",
    "pricing_kicker": "Faire globale SaaS-Preise",
    "pricing_h2": "60 Tage kostenlos starten. Volle Kontrolle über Ihre Daten.",
    "pricing_h1": "Smart Retail POS Preise & Tarife",
    "lbl_store_id": "Ihre Store-ID (Optional):",
    "lbl_referred_by": "Empfohlen von Store-ID:",
    "lbl_currency": "Währung:",
    "plan_trial": "60-Tage-Gratis-Test",
    "plan_monthly": "Monatlich Pro",
    "plan_yearly": "Jährlich Pro",
    "btn_launch_trial": "Kostenlos testen →",
    "btn_sub_monthly": "Monatlich abonnieren (Paddle) →",
    "btn_sub_yearly": "Jährlich abonnieren (39% sparen) →",
    "ref_kicker": "Stapelbare Empfehlungsprämie",
    "ref_h2": "Geschäfte empfehlen & automatisch Gratismonate sammeln",
    "ref_btn": "Empfehlungslink kopieren",
    "faq_badge": "Kundensupport FAQ",
    "faq_h2": "Häufig gestellte Fragen",
    "nav_help": "Hilfe-Handbuch"
  },
  "pt": {
    "ann_text": "Teste grátis de 60 dias • 100% offline no Android, iPhone e PC • 14 idiomas",
    "ann_cta": "Abrir PDV Online",
    "nav_home": "Início",
    "nav_screenshots": "Telas",
    "nav_features": "Recursos",
    "nav_solutions": "Segmentos",
    "nav_pricing": "Preços",
    "nav_tools": "Ferramentas",
    "nav_faq": "Dúvidas",
    "nav_terms": "Termos",
    "nav_privacy": "Privacidade",
    "nav_refund": "Reembolso",
    "cta_open_pos": "Abrir App PDV",
    "cta_start_trial": "Iniciar Teste Grátis de 60 Dias",
    "cta_view_plans": "Ver Planos Pro ($3.99/mês)",
    "hero_pill": "PDV de Varejo 100% Offline",
    "hero_pill_sub": "12 Regimes Fiscais • 14 Idiomas",
    "hero_h1_pre": "Frente de Caixa Rápido e Estoque PDV para",
    "hero_h1_hl": "Lojas do Mundo Todo.",
    "hero_desc": "Feito para mercados, restaurantes, hotéis, farmácias, lojas de roupas e balcões de varejo. Leitor de código de barras em 4 modos, impressão térmica 80 mm Bluetooth ou A4 e controle de fiado offline.",
    "stat_countries": "12 Países",
    "stat_trial": "60 Dias Grátis",
    "stat_platforms": "14 Idiomas • RTL",
    "pricing_kicker": "Preços SaaS Globais Acessíveis",
    "pricing_h2": "Comece grátis por 60 dias. Controle total dos seus dados.",
    "pricing_h1": "Preços e Planos do Smart Retail POS",
    "lbl_store_id": "Seu Store ID (Opcional):",
    "lbl_referred_by": "Indicado por Store ID:",
    "lbl_currency": "Moeda:",
    "plan_trial": "Teste Grátis 60 Dias",
    "plan_monthly": "Mensal Pro",
    "plan_yearly": "Anual Pro",
    "btn_launch_trial": "Iniciar Teste Grátis →",
    "btn_sub_monthly": "Assinar Mensal (Paddle) →",
    "btn_sub_yearly": "Assinar Anual (Economize 39%) →",
    "ref_kicker": "Bônus Acumulável por Indicação",
    "ref_h2": "Indique Lojas e Acumule Meses Grátis Automaticamente",
    "ref_btn": "Copiar Link",
    "faq_badge": "Suporte ao Cliente FAQ",
    "faq_h2": "Perguntas Frequentes",
    "nav_help": "Guia de Ajuda"
  }
};

  function injectRtlStyleSheet() {
    if (document.getElementById("sb-site-rtl-style")) return;
    const style = document.createElement("style");
    style.id = "sb-site-rtl-style";
    style.textContent = `
      @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Noto+Sans+Arabic:wght@400;600;700&display=swap');
      html[dir="rtl"] body {
        font-family: 'Cairo', 'Noto Sans Arabic', 'Tahoma', 'Inter', sans-serif !important;
        line-height: 1.65;
      }
      html[dir="rtl"] [class*="space-x-"] > :not([hidden]) ~ :not([hidden]) {
        --tw-space-x-reverse: 1 !important;
      }
      html[dir="rtl"] [class*="tracking-"] {
        letter-spacing: 0 !important;
      }
      html[dir="rtl"] .mr-1 { margin-right: 0 !important; margin-left: 0.25rem !important; }
      html[dir="rtl"] .mr-1\.5 { margin-right: 0 !important; margin-left: 0.375rem !important; }
      html[dir="rtl"] .mr-2 { margin-right: 0 !important; margin-left: 0.5rem !important; }
      html[dir="rtl"] .ml-1 { margin-left: 0 !important; margin-right: 0.25rem !important; }
      html[dir="rtl"] .text-left { text-align: right !important; }
      html[dir="rtl"] .text-right { text-align: left !important; }
      html[dir="rtl"] .fa-arrow-right,
      html[dir="rtl"] .fa-arrow-left,
      html[dir="rtl"] .fa-chevron-right {
        transform: scaleX(-1);
        display: inline-block;
      }
      html[dir="rtl"] .font-mono,
      html[dir="rtl"] code,
      html[dir="rtl"] input[type="email"],
      html[dir="rtl"] #web-price-trial,
      html[dir="rtl"] #web-price-monthly,
      html[dir="rtl"] #web-price-yearly,
      html[dir="rtl"] #paddle-store-id-input,
      html[dir="rtl"] #paddle-referred-by-input,
      html[dir="rtl"] #ref-link-store-id {
        direction: ltr;
        unicode-bidi: isolate;
      }
    `;
    document.head.appendChild(style);
  }

  function getSavedSiteLang() {
    try {
      const urlLang = new URLSearchParams(window.location.search || "").get("lang");
      if (urlLang && SITE_I18N[urlLang.toLowerCase()]) {
        const clean = urlLang.toLowerCase();
        localStorage.setItem(SITE_LANG_KEY, clean);
        return clean;
      }
      const saved = localStorage.getItem(SITE_LANG_KEY);
      if (saved && SITE_I18N[saved]) return saved;
    } catch (_) {}
    return "en";
  }

  function updatePosLaunchLinks(langCode) {
    document.querySelectorAll('a[href*="smartretailergrocery.netlify.app"]').forEach((a) => {
      try {
        const u = new URL(a.getAttribute("href"));
        if (langCode && langCode !== "en") {
          u.searchParams.set("lang", langCode);
        } else {
          u.searchParams.delete("lang");
        }
        a.setAttribute("href", u.toString());
      } catch (_) {}
    });
  }

  function applySiteLanguage(langCode) {
    const code = SITE_I18N[langCode] ? langCode : "en";
    const dict = SITE_I18N[code] || SITE_I18N.en;
    const fallback = SITE_I18N.en;

    if (RTL_LANGS.has(code)) injectRtlStyleSheet();

    document.querySelectorAll("[data-site-i18n]").forEach((el) => {
      const key = el.getAttribute("data-site-i18n");
      const val = dict[key] || fallback[key];
      if (val) el.textContent = val;
    });

    const isRtl = RTL_LANGS.has(code);
    document.documentElement.setAttribute("lang", code);
    document.documentElement.setAttribute("dir", isRtl ? "rtl" : "ltr");
    if (document.body) document.body.setAttribute("dir", isRtl ? "rtl" : "ltr");

    const sel = document.getElementById("site-lang-select");
    if (sel && sel.value !== code) sel.value = code;

    updatePosLaunchLinks(code);

    try {
      localStorage.setItem(SITE_LANG_KEY, code);
      window.dispatchEvent(new CustomEvent("sb:site-lang-changed", { detail: { lang: code, isRtl } }));
    } catch (_) {}
  }

  function injectLangSelectorStyles() {
    if (document.getElementById("sb-site-lang-style")) return;
    const style = document.createElement("style");
    style.id = "sb-site-lang-style";
    style.textContent = `
      #site-lang-wrap {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background-color: #0f172a;
        border: 1px solid #334155;
        border-radius: 0.75rem;
        padding: 0.375rem 0.55rem;
        flex-shrink: 0;
        color-scheme: dark;
      }
      #site-lang-select {
        background-color: #0f172a !important;
        color: #f8fafc !important;
        border: 0 !important;
        outline: none !important;
        font-weight: 700;
        font-size: 12px;
        line-height: 1.25;
        cursor: pointer;
        color-scheme: dark;
      }
      #site-lang-select option {
        background-color: #0f172a !important;
        color: #f8fafc !important;
      }
    `;
    document.head.appendChild(style);
  }

  function mountLangSelectorIfMissing() {
    if (document.getElementById("site-lang-select")) return;
    const headerRow = document.querySelector("header > div");
    if (!headerRow) return;

    injectLangSelectorStyles();

    const wrap = document.createElement("div");
    wrap.id = "site-lang-wrap";
    wrap.className = "flex items-center bg-slate-900 border border-slate-700 rounded-xl px-2 py-1.5 text-xs shrink-0";
    wrap.innerHTML = `
      <i class="fa-solid fa-language text-amber-400 text-xs" style="color:#fbbf24;" aria-hidden="true"></i>
      <select id="site-lang-select" aria-label="Website Language" class="bg-slate-900 text-white font-bold text-xs focus:outline-none cursor-pointer" style="background-color:#0f172a;color:#f8fafc;border:0;outline:none;color-scheme:dark;">
        <option value="en" style="background-color:#0f172a;color:#f8fafc;">English</option>
        <option value="hi" style="background-color:#0f172a;color:#f8fafc;">हिन्दी (Hindi)</option>
        <option value="bn" style="background-color:#0f172a;color:#f8fafc;">বাংলা (Bengali)</option>
        <option value="ne" style="background-color:#0f172a;color:#f8fafc;">नेपाली (Nepali)</option>
        <option value="ta" style="background-color:#0f172a;color:#f8fafc;">தமிழ் (Tamil)</option>
        <option value="mr" style="background-color:#0f172a;color:#f8fafc;">मराठी (Marathi)</option>
        <option value="ar" style="background-color:#0f172a;color:#f8fafc;">العربية (Arabic)</option>
        <option value="ur" style="background-color:#0f172a;color:#f8fafc;">اردو (Urdu)</option>
        <option value="ja" style="background-color:#0f172a;color:#f8fafc;">日本語</option>
        <option value="zh" style="background-color:#0f172a;color:#f8fafc;">中文</option>
        <option value="es" style="background-color:#0f172a;color:#f8fafc;">Español</option>
        <option value="fr" style="background-color:#0f172a;color:#f8fafc;">Français</option>
        <option value="de" style="background-color:#0f172a;color:#f8fafc;">Deutsch</option>
        <option value="pt" style="background-color:#0f172a;color:#f8fafc;">Português</option>
      </select>
    `;
    const lastEl = headerRow.lastElementChild;
    if (lastEl && lastEl.tagName === "DIV") {
      lastEl.prepend(wrap);
    } else if (lastEl && lastEl.tagName === "NAV") {
      lastEl.appendChild(wrap);
    } else {
      headerRow.appendChild(wrap);
    }
  }

  window.getSiteLang = getSavedSiteLang;
  window.applySiteLanguage = applySiteLanguage;

  document.addEventListener("DOMContentLoaded", () => {
    mountLangSelectorIfMissing();
    const sel = document.getElementById("site-lang-select");
    const initial = getSavedSiteLang();
    if (sel) {
      sel.value = initial;
      sel.addEventListener("change", (e) => applySiteLanguage(e.target.value));
    }
    if (initial !== "en") {
      applySiteLanguage(initial);
    } else {
      updatePosLaunchLinks("en");
    }
  });
})();
