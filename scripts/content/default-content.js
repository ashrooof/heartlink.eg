/* Default public content preserves the current experience if Firebase has no data. */
window.HeartLinkDefaultContent = {
  demos: (function () {
    var out = {};
    var list = (window.HeartLinkStudioConfig && window.HeartLinkStudioConfig.TEMPLATES) || [];
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      out[t.id] = {
        title: t.title,
        description: t.description,
        password: t.previewPassword || "",
        category: t.category,
        cover: t.cover,
        url: t.filePath,
        icon: t.category === "occasions" ? "fa-gift" : "fa-heart",
        vip: !!t.vip,
        price: "يبدأ من 200 ج",
        order: i + 1
      };
    }
    return out;
  })()
,
  reviews: 
{"r1": {"name": "Review 1", "image": "https://h.top4top.io/p_3726cy0rn1.jpg", "order": 1}, "r2": {"name": "Review 2", "image": "https://i.top4top.io/p_3726rfo8g1.jpg", "order": 2}, "r3": {"name": "Review 3", "image": "https://j.top4top.io/p_3726jkbvq1.jpg", "order": 3}, "r4": {"name": "Review 4", "image": "https://k.top4top.io/p_3726s2mh01.jpg", "order": 4}, "r5": {"name": "Review 5", "image": "https://b.top4top.io/p_3726r31cf1.jpg", "order": 5}, "r6": {"name": "Review 6", "image": "https://c.top4top.io/p_3726e1z001.jpg", "order": 6}, "r7": {"name": "Review 7", "image": "https://l.top4top.io/p_3726d9asd1.jpg", "order": 7}, "r8": {"name": "Review 8", "image": "https://a.top4top.io/p_3726kx4nm1.jpg", "order": 8}, "r9": {"name": "Review 9", "image": "https://d.top4top.io/p_3726hz51x1.jpg", "order": 9}, "r10": {"name": "Review 10", "image": "https://e.top4top.io/p_37260k2rq1.jpg", "order": 10}, "r11": {"name": "Review 11", "image": "https://f.top4top.io/p_3726gxqcd1.jpg", "order": 11}, "r12": {"name": "Review 12", "image": "https://i.top4top.io/p_3726jlypk1.jpg", "order": 12}, "r13": {"name": "Review 13", "image": "https://g.top4top.io/p_3726wikpz1.jpg", "order": 13}, "r14": {"name": "Review 14", "image": "https://h.top4top.io/p_372665hhh1.jpg", "order": 14}, "r15": {"name": "Review 15", "image": "https://k.top4top.io/p_3726cw3bx1.jpg", "order": 15}, "r16": {"name": "Review 16", "image": "https://a.top4top.io/p_372635wht1.jpg", "order": 16}, "r17": {"name": "Review 17", "image": "https://b.top4top.io/p_37268mhq61.jpg", "order": 17}, "r18": {"name": "Review 18", "image": "https://c.top4top.io/p_37260nnhj1.jpg", "order": 18}, "r19": {"name": "Review 19", "image": "https://j.top4top.io/p_3726wn6dx1.jpg", "order": 19}, "r20": {"name": "Review 20", "image": "https://l.top4top.io/p_3726fm6zs1.jpg", "order": 20}, "r21": {"name": "Review 21", "image": "https://d.top4top.io/p_3726na3bl1.jpg", "order": 21}, "r22": {"name": "Review 22", "image": "https://e.top4top.io/p_37265ki8c1.jpg", "order": 22}, "r23": {"name": "Review 23", "image": "https://f.top4top.io/p_37268zmbx1.jpg", "order": 23}, "r24": {"name": "Review 24", "image": "https://g.top4top.io/p_3726f7mn11.jpg", "order": 24}, "r25": {"name": "Review 25", "image": "https://h.top4top.io/p_3726zhgts1.jpg", "order": 25}, "r26": {"name": "Review 26", "image": "https://i.top4top.io/p_37262v9gq1.jpg", "order": 26}, "r27": {"name": "Review 27", "image": "https://j.top4top.io/p_3726l97pu1.jpg", "order": 27}, "r28": {"name": "Review 28", "image": "https://k.top4top.io/p_372679jh11.jpg", "order": 28}, "r29": {"name": "Review 29", "image": "https://l.top4top.io/p_3726im6b21.jpg", "order": 29}, "r30": {"name": "Review 30", "image": "https://a.top4top.io/p_3726nt0oc1.jpg", "order": 30}, "r31": {"name": "Review 31", "image": "https://b.top4top.io/p_3726yca7i1.jpg", "order": 31}, "r32": {"name": "Review 32", "image": "https://c.top4top.io/p_3726j2a8e1.jpg", "order": 32}, "r33": {"name": "Review 33", "image": "https://d.top4top.io/p_37260sflw1.jpg", "order": 33}, "r34": {"name": "Review 34", "image": "https://e.top4top.io/p_3726x61r61.jpg", "order": 34}, "r35": {"name": "Review 35", "image": "https://f.top4top.io/p_3726kfs3u1.jpg", "order": 35}}
,
  faq: 
{"f1": {"question": "ما هي HeartLink؟", "answer": "HeartLink هي منصة متخصصة في تصميم الهدايا الرقمية التفاعلية وتحويل أي مناسبة إلى تجربة مميزة لا تُنسى.", "order": 1}, "f2": {"question": "ما هي أشكال الهدايا المتوفرة؟", "answer": "يمكن تنفيذ الهدية كرابط أو تطبيق موبايل أو QR Code حسب طلبك.", "order": 2}, "f3": {"question": "ما المناسبات التي يمكن تنفيذها؟", "answer": "أعياد الميلاد، عيد الحب، الخطوبة، الزواج، التخرج، الصلح، المفاجآت، المناسبات العائلية أو أي مناسبة خاصة.", "order": 3}, "f4": {"question": "كيف أطلب؟", "answer": "تواصل معنا عبر الواتساب وأرسل فكرتك أو المناسبة المطلوبة وسنقوم بتنفيذها.", "order": 4}, "f5": {"question": "هل يمكن مشاهدة معاينة قبل التسليم؟", "answer": "نعم، يتم إرسال معاينة للتأكد من رضاك قبل التسليم النهائي.", "order": 5}, "f6": {"question": "هل يمكن التعديل بعد التسليم؟", "answer": "نعم، يوجد تعديلات حسب الباقة المختارة.", "order": 6}, "f7": {"question": "هل يمكن تنفيذ فكرة خاصة غير موجودة بالنماذج؟", "answer": "بالتأكيد، يمكن تنفيذ أي فكرة من الصفر بالكامل.", "order": 7}, "f8": {"question": "هل الهدية تكون تطبيق أم رابط أم QR؟", "answer": "يمكن تنفيذها بأي شكل حسب رغبتك.", "order": 8}, "f9": {"question": "هل يمكن تحويل الهدية إلى تطبيق APK أو iOS؟", "answer": "نعم.", "order": 9}, "f10": {"question": "هل تعمل الهدية على جميع الأجهزة؟", "answer": "نعم، تعمل على الهواتف والكمبيوتر والأجهزة اللوحية.", "order": 10}, "f11": {"question": "هل بياناتي وصوري آمنة؟", "answer": "نعم، يتم التعامل مع جميع البيانات بسرية تامة.", "order": 11}, "f12": {"question": "هل يمكن لشخص آخر رؤية الهدية؟", "answer": "لا، الهدية خاصة بكم فقط.", "order": 12}, "f13": {"question": "هل يمكن الحصول على لوحة تحكم؟", "answer": "نعم، يمكن توفير لوحة تحكم كاملة.", "order": 13}, "f14": {"question": "ماذا يمكنني تعديل من لوحة التحكم؟", "answer": "الصور، الفيديوهات، النصوص، الأغاني، الألوان، كلمة السر، التواريخ وتحكم كامل بالمحتوى.", "order": 14}, "f15": {"question": "هل لوحة التحكم خاصة بي فقط؟", "answer": "نعم، تكون محمية ومخصصة لك وحدك.", "order": 15}, "f16": {"question": "هل توجد عروض أو خصومات؟", "answer": "يتم تقديم عروض وخصومات بشكل دوري.", "order": 16}, "f17": {"question": "كيف يتم الدفع؟", "answer": "يتم الاتفاق على طريقة الدفع أثناء الطلب.", "order": 17}, "f18": {"question": "لماذا أختار HeartLink؟", "answer": "لأننا نحول الذكريات والمشاعر إلى تجربة رقمية تفاعلية فريدة ومميزة مصممة خصيصًا لك.", "order": 18}}
,
  settings: 
{
        logoUrl: "https://d.top4top.io/p_3804fimnq1.jpg",
        brandName: "HeartLink",
        heroKicker: "أول منصة للهدايا الرقمية في مصر",
        heroTitle: "حوّل أي مناسبة إلى تجربة رقمية لا تُنسى",
        heroSubtitle: "منصة HeartLink الرسمية | الجيل الجديد من الهدايا الرقمية في مصر. نبتكر مواقع شخصية، تطبيقات هواتف، وبطاقات QR تفاعلية",
        marqueeText: "عروض مميزة لفترة محدودة على كافة خدمات HeartLink — اطلب هديتك الآن واستمتع بالخصم.",
        demoBtnText: "مشاهدة النماذج",
        orderBtnText: "اطلب الآن",
        whatsapp: "201125674359",
        tiktok: "https://www.tiktok.com/@ba7bak.28"
    }
};
