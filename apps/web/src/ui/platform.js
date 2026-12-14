(() => {
  let lang = "en";
  try {
    lang = localStorage.trustLang || "en";
  } catch {}
  if (!["en", "hi", "mr"].includes(lang)) lang = "en";
  $("language").value = lang;
  const choose = (t) =>
    t.split("|")[["en", "hi", "mr"].indexOf(lang)] || t.split("|")[0];
  const sectors = [
    [
      1,
      "Retail refunds|रिटेल रिफंड|खरेदीचा परतावा",
      "A photo of a broken laptop can trigger a refund. Compare it with the dispatch photo before paying the claim.|टूटे लैपटॉप की तस्वीर पर रिफंड मिल सकता है। भुगतान से पहले उसे सामान भेजते समय ली गई तस्वीर से मिलाएँ।|तुटलेल्या लॅपटॉपच्या फोटोवर परतावा मिळू शकतो. पैसे देण्यापूर्वी तो पाठवतानाच्या फोटोशी पडताळा।",
      "Damaged delivery|क्षतिग्रस्त डिलीवरी|खराब झालेली वस्तू",
    ],
    [
      2,
      "Insurance claims|बीमा दावे|विमा दावे",
      "An edited dent can inflate a repair estimate. Check the damage photo against the original inspection record.|बदली हुई तस्वीर मरम्मत का खर्च बढ़ा सकती है। इसे मूल निरीक्षण रिकॉर्ड से मिलाएँ।|बदललेल्या फोटोमुळे दुरुस्तीचा खर्च वाढू शकतो. मूळ तपासणीच्या नोंदीशी तुलना करा.",
      "Vehicle damage|वाहन को नुकसान|वाहनाचे नुकसान",
    ],
    [
      7,
      "Expense reports|खर्च की रिपोर्ट|खर्चाचे अहवाल",
      "A changed total can lead to an overpayment. Check the receipt against the payment record and inspect the PDF totals.|बदली हुई राशि से अधिक भुगतान हो सकता है। रसीद और भुगतान का मिलान करें और PDF का कुल जाँचें।|बदललेल्या रकमेमुळे जास्त पैसे दिले जाऊ शकतात. पावती आणि व्यवहाराची नोंद तपासा. PDF मधील बेरीज पाहा.",
      "Purchase receipt|खरीद की रसीद|खरेदीची पावती",
    ],
    [
      5,
      "Online marketplaces|ऑनलाइन बाज़ार|ऑनलाइन बाजार",
      "A generated listing photo can hide damage or advertise an item that does not exist. Ask the seller for another angle before paying.|AI से बनी तस्वीर नुकसान छिपा सकती है। भुगतान से पहले विक्रेता से दूसरे कोण की तस्वीर माँगें।|AI ने तयार केलेला फोटो नुकसान लपवू शकतो. पैसे देण्यापूर्वी विक्रेत्याकडून दुसऱ्या बाजूचा फोटो मागा.",
      "Furniture listing|फ़र्नीचर विज्ञापन|फर्निचरची जाहिरात",
    ],
  ];
  let selected = 0;
  function industry() {
    $("sectors").replaceChildren();
    sectors.forEach(([id, title, description, caption], i) => {
      const item = document.createElement("div"),
        b = line(item, "button", choose(title)),
        p = line(item, "p", choose(description));
      b.setAttribute("aria-expanded", i === selected);
      p.hidden = i !== selected;
      p.id = "sector" + i;
      b.setAttribute("aria-controls", p.id);
      b.onclick = () => {
        selected = i;
        industry();
        $("sectors").children[i].firstChild.focus({ preventScroll: true });
      };
      if (i === selected) {
        $("evidencePic").src = "assets/images/" + id + ".webp";
        $("evidencePic").alt = $("evidenceTitle").textContent = choose(caption);
        $("tryCase").onclick = () =>
          $("examples").children[
            cases.findIndex((c) => c[0] === String(id))
          ].click();
      }
      $("sectors").append(item);
    });
  }
  const faq = [
    [
      "Does it cost anything to check a photo or PDF?|तस्वीर या PDF की जाँच का कितना शुल्क है?|फोटो किंवा PDF तपासणीसाठी किती शुल्क आहे?",
      "There’s no per-scan charge in this preview. You can check a single receipt or review several claims without buying credits. Each PDF can contain up to 50 pages and must be under 25 MB.|इस प्रीव्यू में हर जाँच मुफ़्त है। एक रसीद या कई दावों की जाँच के लिए क्रेडिट खरीदने की ज़रूरत नहीं है। हर PDF 50 पेज और 25 MB तक की हो सकती है।|या आवृत्तीत तपासणी मोफत आहे. एक पावती किंवा अनेक दावे तपासण्यासाठी क्रेडिट विकत घ्यावे लागत नाही. प्रत्येक PDF जास्तीत जास्त 50 पाने आणि 25 MB ची असावी.",
    ],
    [
      "How can I spot a fake photo, an altered receipt or a forged PDF?|नकली तस्वीर, बदली हुई रसीद या जाली PDF कैसे पहचानें?|बनावट फोटो, बदललेली पावती किंवा खोटी PDF कशी ओळखावी?",
      "For a photo, start with the AI score and compare the image with an aligned original if you have one. For a PDF, look for highlighted annotations and inconsistent totals. On simple USD and INR invoices, TrustLayer checks whether the subtotal plus tax equals the stated total. Confirm any discrepancy against the seller’s records.|तस्वीर का AI स्कोर देखें और उपलब्ध हो तो उसी आकार की मूल तस्वीर से मिलाएँ। PDF में चिह्नित टिप्पणियाँ और राशि देखें। डॉलर या रुपये के साधारण बिल पर उपकुल और कर जोड़कर कुल से मिलाया जाता है। अंतर की पुष्टि विक्रेता के रिकॉर्ड से करें।|फोटोचे AI गुण पाहा आणि शक्य असल्यास समान आकाराच्या मूळ फोटोशी तुलना करा. PDF मधील चिन्हांकित टिप्पण्या आणि रक्कम तपासा. डॉलर किंवा रुपयातील साध्या बिलात उपबेरीज आणि कर यांची बेरीज एकूण रकमेशी जुळते का ते पाहिले जाते. फरक असल्यास विक्रेत्याच्या नोंदी तपासा.",
    ],
    [
      "Can I check a claim while the customer is waiting?|क्या ग्राहक के इंतज़ार करते समय दावा जाँच सकते हैं?|ग्राहक थांबलेला असताना दावा तपासता येईल का?",
      "Yes. You can start a scan in your browser. The first media scan downloads about 98 MB, so it helps to run a gallery example before a busy shift. Later scans depend on your device, file size and page count.|हाँ। ब्राउज़र में जाँच शुरू करें। पहली मीडिया जाँच में लगभग 98 MB डाउनलोड होता है। पहले गैलरी का एक उदाहरण चला लें। बाद की जाँच का समय डिवाइस, फ़ाइल और पेजों पर निर्भर है।|हो. ब्राउझरमध्ये तपासणी सुरू करा. पहिल्या मीडिया तपासणीसाठी सुमारे 98 MB डाउनलोड होतो. आधी गॅलरीतील उदाहरण तपासा. पुढील वेळ उपकरण, फाइलचा आकार आणि पानांच्या संख्येवर अवलंबून असतो.",
    ],
    [
      "Can I use TrustLayer beyond refund claims?|क्या इसका उपयोग रिफंड के अलावा भी कर सकते हैं?|परताव्याच्या दाव्यांव्यतिरिक्त याचा वापर करता येतो का?",
      "You can review vehicle damage photos, marketplace listings, expense receipts and video evidence. For a video, TrustLayer samples up to 20 frames. Check the original recording if a brief edit could affect your decision.|वाहन के नुकसान की तस्वीरें, विज्ञापन, रसीदें और वीडियो जाँच सकते हैं। वीडियो के 20 तक फ़्रेम जाँचे जाते हैं। छोटे बदलाव के लिए मूल रिकॉर्डिंग देखें।|वाहनाच्या नुकसानीचे फोटो, जाहिराती, पावत्या आणि व्हिडिओ तपासता येतात. व्हिडिओच्या जास्तीत जास्त 20 फ्रेम तपासल्या जातात. लहान बदलांसाठी मूळ रेकॉर्डिंग पाहा.",
    ],
    [
      "What evidence can I share with a reviewer?|समीक्षक को क्या सबूत दे सकते हैं?|पुनरावलोकनासाठी कोणते पुरावे देता येतात?",
      "Open a scan report to save JSON or choose Print / PDF for a readable copy. An image report includes model scores. A PDF report lists findings by page. Keep the original file separately so another reviewer can repeat the check.|रिपोर्ट खोलकर JSON सहेजें या प्रिंट से PDF बनाएँ। तस्वीर की रिपोर्ट में स्कोर और PDF की रिपोर्ट में हर पेज के निष्कर्ष हैं। दोबारा जाँच के लिए मूल फ़ाइल अलग रखें।|अहवाल उघडून JSON जतन करा किंवा प्रिंटमधून PDF तयार करा. फोटोच्या अहवालात गुण आणि PDF च्या अहवालात प्रत्येक पानाचे निष्कर्ष दिसतात. पुन्हा तपासण्यासाठी मूळ फाइल वेगळी ठेवा.",
    ],
    [
      "What if a genuine customer’s photo gets flagged?|अगर असली तस्वीर पर भी चेतावनी मिले तो क्या करें?|खरा फोटो संशयास्पद दाखवला तर काय करावे?",
      "Ask for the original file or another angle before rejecting a claim. Compression can change pixels, and printed text often appears red on a texture map. The AI score is an estimate. Independent accuracy testing is still pending.|दावा अस्वीकार करने से पहले मूल फ़ाइल या दूसरे कोण की तस्वीर माँगें। कंप्रेशन से पिक्सेल बदलते हैं और छपा पाठ लाल दिख सकता है। AI स्कोर अनुमान है। स्वतंत्र परीक्षण बाकी है।|दावा नाकारण्यापूर्वी मूळ फाइल किंवा दुसऱ्या कोनातून घेतलेला फोटो मागा. कॉम्प्रेशनमुळे पिक्सेल बदलतात आणि छापील मजकूर लाल दिसू शकतो. AI गुण अंदाज आहेत. स्वतंत्र चाचणी बाकी आहे.",
    ],
    [
      "Can our team connect TrustLayer to an existing review process?|क्या हमारी टीम अपनी मौजूदा प्रक्रिया में TrustLayer जोड़ सकती है?|आमच्या सध्याच्या प्रक्रियेत TrustLayer वापरता येईल का?",
      "For now, a reviewer can scan a file and attach the exported report to a case. This preview has no public API, shared team inbox or automatic approval workflow.|अभी समीक्षक फ़ाइल जाँचकर रिपोर्ट को केस के साथ जोड़ सकते हैं। इस प्रीव्यू में सार्वजनिक API, साझा इनबॉक्स या स्वचालित मंज़ूरी उपलब्ध नहीं है।|सध्या फाइल तपासून अहवाल प्रकरणाला जोडता येतो. या आवृत्तीत सार्वजनिक API, सामायिक इनबॉक्स किंवा स्वयंचलित मंजुरी उपलब्ध नाही.",
    ],
    [
      "Where do customer files and scan reports go?|ग्राहकों की फ़ाइलें और रिपोर्ट कहाँ रहती हैं?|ग्राहकांच्या फाइल आणि अहवाल कुठे राहतात?",
      "TrustLayer processes files in your browser. Your selected files stay on your device. History keeps the last ten reports in this tab, including filenames and scores. Clear History before handing over a shared device. Downloaded copies remain wherever you saved them.|फ़ाइलें आपके डिवाइस पर ब्राउज़र में जाँची जाती हैं। इतिहास में नाम और स्कोर सहित पिछली दस रिपोर्ट इसी टैब में रहती हैं। साझा डिवाइस देने से पहले इतिहास मिटाएँ। डाउनलोड की गई प्रतियाँ अलग रहती हैं।|फाइल तुमच्या उपकरणावरील ब्राउझरमध्ये तपासली जाते. इतिहासात नाव व गुणांसह मागील दहा अहवाल याच टॅबमध्ये राहतात. सामायिक उपकरण देण्यापूर्वी इतिहास हटवा. डाउनलोड केलेल्या प्रती स्वतंत्र राहतात.",
    ],
  ];
  let page = $("insights").hidden ? "home" : deepMode() ? "deepfake" : mode;
  const detectorFaq = {
    image: [
      [
        "How do I check if a picture was generated by AI?|AI से बनी तस्वीर कैसे जाँचें?|AI ने तयार केलेला फोटो कसा तपासावा?",
        "Upload the original image, paste a direct link or select an example. The AI score combines artificial and deepfake scores. Verify the source before drawing conclusions.|मूल तस्वीर, सीधा लिंक या उदाहरण चुनें। AI स्कोर कृत्रिम और डीपफेक अंकों का जोड़ है। स्रोत की पुष्टि करें।|मूळ फोटो, थेट लिंक किंवा उदाहरण निवडा. AI गुण कृत्रिम आणि डीपफेक गुणांची बेरीज आहेत. स्रोत तपासा.",
      ],
      [
        "Which images can I use?|कौन सी तस्वीरें जाँच सकते हैं?|कोणते फोटो वापरता येतील?",
        "Choose JPG, PNG or WebP files up to 100 MB and 32 megapixels. Bulk analysis accepts up to ten images. URL analysis needs an HTTPS link that allows browser access.|JPG, PNG या WebP 100 MB और 32 मेगापिक्सेल तक। एक साथ दस तस्वीरें जाँच सकते हैं। लिंक के लिए HTTPS और ब्राउज़र अनुमति ज़रूरी है।|JPG, PNG किंवा WebP 100 MB आणि 32 मेगापिक्सेलपर्यंत. एकावेळी दहा फोटो तपासता येतात. HTTPS लिंकला ब्राउझरची परवानगी हवी.",
      ],
      [
        "Does the heatmap identify an edit?|क्या हीटमैप बदलाव दिखाता है?|हीटमॅप बदल दाखवतो का?",
        "It shows texture strength. To locate changed pixels, compare a second aligned copy of the same size. Compression can also cause differences.|यह बनावट दिखाता है। बदलाव देखने के लिए समान आकार की मूल प्रति से तुलना करें। कंप्रेशन से भी अंतर आता है।|तो पोत दाखवतो. समान आकाराच्या मूळ प्रतीशी तुलना करा. कॉम्प्रेशनमुळेही फरक दिसू शकतो.",
      ],
      faq[5],
      faq[7],
    ],
    pdf: [
      [
        "Can a PDF scan prove forgery?|क्या PDF जाँच जालसाज़ी साबित करती है?|PDF तपासणी बनावटपणा सिद्ध करते का?",
        "No. The report highlights findings for review. Confirm suspicious details with the issuer. TrustLayer cannot verify signatures or determine who created a PDF.|नहीं। रिपोर्ट में जाँच के संकेत मिलते हैं। जारीकर्ता से पुष्टि करें। हस्ताक्षर या लेखक सत्यापित नहीं होते।|नाही. अहवाल तपासणीचे संकेत देतो. जारी करणाऱ्याकडून पुष्टी करा. स्वाक्षरी किंवा लेखक तपासता येत नाही.",
      ],
      [
        "How does the receipt check work?|रसीद की जाँच कैसे होती है?|पावती कशी तपासली जाते?",
        "On simple USD or INR receipts, TrustLayer compares subtotal plus tax with the total. Select the receipt example to see a highlighted mismatch. Discounts and fees can require manual review.|USD या INR के साधारण बिल में उपकुल और कर जोड़कर कुल से मिलाते हैं। अंतर देखने के लिए रसीद चुनें। छूट अलग से जाँचें।|USD किंवा INR बिलातील उपबेरीज व कर एकूण रकमेशी जुळतात का ते पाहतो. फरक पाहण्यासाठी पावती निवडा. सवलत वेगळी तपासा.",
      ],
      [
        "Can I scan a photographed document?|क्या फोटो वाला दस्तावेज़ जाँच सकते हैं?|फोटो असलेले कागदपत्र चालते का?",
        "Image-only pages display for visual review. There is no OCR, so calculations require selectable text. Use an unlocked PDF up to 25 MB and 50 pages.|तस्वीर वाले पेज खुद जाँचें। OCR नहीं है। गणना के लिए चयन योग्य पाठ चाहिए। सीमा 25 MB और 50 पेज है।|फोटो असलेली पाने स्वतः तपासा. OCR उपलब्ध नाही. गणनेसाठी निवडता येणारा मजकूर हवा. मर्यादा 25 MB आणि 50 पाने.",
      ],
      faq[4],
      faq[7],
    ],
  };
  detectorFaq.deepfake = [
    [
      "How does deepfake detection work?|डीपफेक जाँच कैसे होती है?|डीपफेक तपासणी कशी होते?",
      "The same visual classifier scores a still photo or up to 20 frames from a video. The video result is the average of the sampled frames. Audio, lip sync and motion between frames are outside this check.|तस्वीर या वीडियो के 20 तक फ़्रेम का औसत स्कोर मिलता है। आवाज़ या लिप सिंक जाँच नहीं होती।|फोटो किंवा व्हिडिओच्या 20 फ्रेमपर्यंत गुण तपासले जातात. आवाज किंवा लिप सिंक तपासला जात नाही.",
    ],
    [
      "Can a score prove a face swap?|क्या स्कोर चेहरा बदलने का प्रमाण है?|गुण म्हणजे चेहरा बदलल्याचा पुरावा आहे का?",
      "No. The model can flag visual patterns associated with deepfakes. It cannot identify a person or prove that a face was replaced. Confirm the source independently.|नहीं। मॉडल संकेत देता है। पहचान या चेहरा बदलने की पुष्टि नहीं करता।|नाही. मॉडेल संकेत देते. ओळख किंवा चेहरा बदलला हे सिद्ध होत नाही.",
    ],
    [
      "Why are there two scores?|दो स्कोर क्यों हैं?|दोन गुण का आहेत?",
      "Deepfake is one model category. The combined AI score adds the artificial and deepfake categories. Neither is a verified probability.|कुल AI स्कोर में कृत्रिम और डीपफेक स्कोर जुड़ते हैं। दोनों अनुमान हैं।|कृत्रिम आणि डीपफेक गुणांची बेरीज म्हणजे AI गुण. दोन्ही अंदाज आहेत.",
    ],
    [
      "What files can I check?|कौन सी फ़ाइलें जाँच सकते हैं?|कोणत्या फाइल तपासता येतात?",
      "Use MP4 or WebM up to 10 minutes, or JPG, PNG and WebP images up to 32 megapixels. Files must be at most 100 MB and playable in your browser.|MP4 या WebM 10 मिनट तक। JPG, PNG, WebP 32 मेगापिक्सेल तक। अधिकतम 100 MB।|MP4 किंवा WebM 10 मिनिटांपर्यंत. JPG, PNG, WebP 32 मेगापिक्सेलपर्यंत. कमाल 100 MB.",
    ],
    [
      "Can I check a live stream?|क्या लाइव स्ट्रीम जाँच सकते हैं?|थेट प्रसारण तपासता येते का?",
      "Live camera checks frames from your device with permission. Remote streaming URLs and voice analysis are unsupported.|अनुमति से डिवाइस कैमरा जाँचें। स्ट्रीम लिंक और आवाज़ समर्थित नहीं हैं।|परवानगीने कॅमेरा तपासा. स्ट्रीम लिंक आणि आवाज तपासता येत नाही.",
    ],
    faq[2],
    faq[5],
    faq[7],
  ];
  detectorFaq.pdf.splice(
    3,
    0,
    [
      "Can the detector tell which AI made a PDF?|क्या PDF बनाने वाले AI का पता चलता है?|PDF तयार करणारे AI कळते का?",
      "No. It reports readable metadata and selected annotations. Metadata can be changed or removed. Ask the issuer for a verified copy.|नहीं। मेटाडेटा बदल सकता है। जारीकर्ता से पुष्टि करें।|नाही. मेटाडेटा बदलू शकतो. जारीकर्त्याकडून खात्री करा.",
    ],
    [
      "How long does a scan take?|जाँच में कितना समय लगता है?|तपासणीला किती वेळ लागतो?",
      "Small documents can finish in seconds. Processing time varies with page count, graphics and your device. Progress is shown page by page.|छोटी फ़ाइल सेकंड में जाँची जा सकती है। समय पेज और डिवाइस पर निर्भर है।|छोटी फाइल काही सेकंदांत तपासता येते. वेळ पाने आणि उपकरणावर अवलंबून असतो.",
    ],
    faq[6],
  );
  document.addEventListener("toolchange", (e) => {
    if (page !== e.detail) {
      page = e.detail;
      questions(true);
    }
  });
  function questions(reset = false) {
    const heading =
      page === "deepfake"
        ? "Deepfake detection FAQ|डीपफेक जाँच के सवाल|डीपफेक तपासणीचे प्रश्न"
        : page === "pdf"
          ? "PDF detector FAQ|PDF जाँच के सवाल|PDF तपासणीचे प्रश्न"
          : page === "image"
            ? "AI image detector FAQ|AI तस्वीर जाँच के सवाल|AI फोटो तपासणीचे प्रश्न"
            : "What teams ask before approving a claim|दावा मंज़ूर करने से पहले टीम क्या पूछती है?|दावा मंजूर करण्यापूर्वी संघाचे कोणते प्रश्न असतात?";
    document.querySelector("#faq h2").textContent = choose(heading);
    document.querySelector("#faq .eyebrow").textContent = choose(
      page === "home"
        ? "Fraud review FAQ|धोखाधड़ी जाँच के सवाल|फसवणूक तपासणीचे प्रश्न"
        : "Support|सहायता|मदत",
    );
    const list = detectorFaq[page] || faq;
    const old = all("#questions details");
    const current = !reset && old.length ? old.findIndex((d) => d.open) : 0;
    $("questions").replaceChildren();
    list.forEach(([q, a], i) => {
      const d = document.createElement("details");
      d.name = "review-faq";
      if (i === list.length - 1) d.id = "local";
      line(d, "summary", choose(q));
      line(d, "p", choose(a));
      d.open = i === current;
      $("questions").append(d);
    });
  }
  const card = document.querySelector(".case"),
    dock = document.createComment("receipt");
  card.before(dock);
  card.classList.add("play");
  let paused = reduced.matches;
  function playback() {
    card.classList.toggle("paused", paused);
    $("replay").textContent = choose(
      paused ? "Play ▶|चलाएँ ▶|सुरू करा ▶" : "Pause ⏸|रोकें ⏸|थांबवा ⏸",
    );
  }
  $("replay").onclick = () => {
    paused = !paused;
    playback();
  };
  reduced.addEventListener("change", () => {
    paused = reduced.matches;
    playback();
  });
  $("demo").onclick = () => {
    closeNav();
    $("demoStage").append(card);
    $("tour").showModal();
  };
  $("tour").onclose = () => dock.after(card);
  $("runReceipt").addEventListener("click", () => {
    if ($("tour").open) $("tour").close();
  });
  $("signin").onclick = () => {
    closeNav();
    $("account").showModal();
  };
  $("myReports").onclick = () => {
    $("account").close();
    $("historyBtn").click();
  };
  all("[data-dismiss]").forEach(
    (b) => (b.onclick = () => b.closest("dialog").close()),
  );
  const narrow = matchMedia("(max-width:680px)");
  function fit() {
    (narrow.matches ? $("mobileActions") : $("access")).append(
      $("accountButtons"),
    );
  }
  narrow.addEventListener("change", fit);
  fit();
  const words = `Licenses|लाइसेंस|परवाने
Software licenses|सॉफ़्टवेयर लाइसेंस|सॉफ्टवेअर परवाने
These tools power TrustLayer. Select a component to read its license.|TrustLayer में इस्तेमाल हुए सॉफ़्टवेयर का लाइसेंस पढ़ने के लिए उसका नाम चुनें।|TrustLayer मध्ये वापरलेल्या सॉफ्टवेअरचा परवाना वाचण्यासाठी त्याचे नाव निवडा.
AI model|AI मॉडल|AI मॉडेल
Deepfake detector|डीपफेक जाँच|डीपफेक तपासणी
Deepfake detection|डीपफेक जाँच|डीपफेक तपासणी
Deepfake detector for videos and images|वीडियो और तस्वीर की डीपफेक जाँच|व्हिडिओ व फोटोची डीपफेक तपासणी
Review a photo or video for signs of synthetic content. Check the deepfake score alongside the other model scores.|तस्वीर या वीडियो में कृत्रिम सामग्री जाँचें। डीपफेक और अन्य स्कोर देखें।|फोटो किंवा व्हिडिओत कृत्रिम सामग्री तपासा. डीपफेक आणि इतर गुण पहा.
Images & video|तस्वीरें और वीडियो|फोटो आणि व्हिडिओ
Check a portrait or inspect up to 20 frames from a video.|फ़ोटो या वीडियो के 20 तक फ़्रेम जाँचें।|फोटो किंवा व्हिडिओच्या 20 फ्रेमपर्यंत तपासा.
Check for deepfakes →|डीपफेक जाँचें →|डीपफेक तपासा →
Video timestamps and frame scores|वीडियो समय और फ़्रेम स्कोर|व्हिडिओ वेळ आणि फ्रेम गुण
Image texture and pixel comparison|बनावट और पिक्सेल तुलना|पोत आणि पिक्सेल तुलना
Local analysis without audio|बिना आवाज़ स्थानीय जाँच|आवाजाशिवाय स्थानिक तपासणी
Deepfake score|डीपफेक स्कोर|डीपफेक गुण
Scan example ↗|उदाहरण जाँचें ↗|उदाहरण तपासा ↗
Examples from|उदाहरणों का स्रोत|उदाहरणांचा स्रोत
From upload to decision|अपलोड से निर्णय तक|अपलोडपासून निर्णयापर्यंत
Small PDFs can finish in seconds. Larger files take longer as each page is checked.|छोटी PDF की जाँच सेकंड में हो सकती है। बड़ी फ़ाइल में हर पेज की जाँच के कारण अधिक समय लगता है।|लहान PDF काही सेकंदांत तपासता येते. मोठ्या फाइलमधील प्रत्येक पान तपासायला अधिक वेळ लागतो.
Tools|टूल|साधने
Industries|उद्योग|उद्योग
Scan tools|जाँच टूल|तपासणी साधने
Image forensics|तस्वीर की जाँच|फोटो तपासणी
Fake PDF detector|जाली PDF की जाँच|बनावट PDF तपासणी
Inspect a PDF in one upload|एक बार में PDF जाँचें|एकाच वेळी PDF तपासा
Review invoices, statements and agreements for mismatched totals, document changes and added markup.|बिल, स्टेटमेंट और समझौतों में गलत योग, बदलाव और टिप्पणियाँ जाँचें।|बिले, विवरणपत्रे आणि करारांतील चुकीची बेरीज, बदल व खुणा तपासा.
Look for signs of AI generation and deepfake edits in photos. Explore the texture map or compare a second copy to see what changed.|फ़ोटो में AI और डीपफेक के संकेत देखें। बनावट जाँचें या दूसरी प्रति से तुलना करें।|फोटोंमधील AI आणि डीपफेकचे संकेत तपासा. पोत पाहा किंवा दुसऱ्या प्रतीशी तुलना करा.
Start free analysis →|मुफ़्त जाँच करें →|मोफत तपासा →
Try it free →|मुफ़्त आज़माएँ →|मोफत वापरून पाहा →
Page-by-page findings|हर पेज की रिपोर्ट|प्रत्येक पानाचा अहवाल
Invoice checks in USD and INR|डॉलर और रुपये के बिल की जाँच|डॉलर व रुपयांतील बिलांची तपासणी
No file upload to a server|फ़ाइल सर्वर पर नहीं जाती|फाइल सर्व्हरवर जात नाही
AI and deepfake scores|AI और डीपफेक स्कोर|AI व डीपफेक गुण
Texture map and pixel comparison|बनावट और पिक्सेल की तुलना|पोत आणि पिक्सेलची तुलना
Single and bulk image analysis|एक या कई तस्वीरों की जाँच|एक किंवा अनेक फोटो तपासा
Try a fictional document|नमूना दस्तावेज़ आज़माएँ|नमुना कागदपत्र तपासा
Bank statement|बैंक स्टेटमेंट|बँक विवरणपत्र
Driver record|चालक का रिकॉर्ड|चालकाची नोंद
Public notice|सार्वजनिक सूचना|जाहीर सूचना
Receipt|रसीद|पावती
Transport agreement|परिवहन समझौता|वाहतूक करार
Wage summary|वेतन विवरण|वेतन तपशील
Social media|सोशल मीडिया|समाजमाध्यमे
Identity check|पहचान जाँच|ओळख तपासणी
Dating profile|डेटिंग प्रोफ़ाइल|डेटिंग प्रोफाइल
Insurance|बीमा|विमा
Example photos from|तस्वीरों का स्रोत|फोटोंचा स्रोत
or drag and drop your PDF here|या PDF यहाँ डालें|किंवा PDF इथे टाका
or drag and drop an image here|या तस्वीर यहाँ डालें|किंवा फोटो इथे टाका
More detection tools|अन्य जाँच टूल|इतर तपासणी साधने
From document to report|दस्तावेज़ से रिपोर्ट तक|कागदपत्र ते अहवाल
What the image report shows|तस्वीर की रिपोर्ट में क्या दिखता है|फोटोच्या अहवालात काय दिसते
Choose a PDF|PDF चुनें|PDF निवडा
Inspect the highlights|चिह्नित भाग देखें|चिन्हांकित भाग पाहा
Review the evidence|सबूत जाँचें|पुरावे तपासा
Model scores|मॉडल स्कोर|मॉडेलचे गुण
Compare originals|मूल से तुलना|मूळशी तुलना
Use an unlocked PDF with up to 50 pages. Scanned pages without readable text need a visual check.|बिना पासवर्ड की 50 पेज तक की PDF चुनें। स्कैन किए पेज खुद देखें।|पासवर्ड नसलेली 50 पानांपर्यंतची PDF निवडा. स्कॅन केलेली पाने स्वतः पहा.
Check marked annotations and compare invoice totals against the subtotal and tax.|टिप्पणियाँ जाँचें और बिल के कुल का उपकुल व कर से मिलान करें।|टिप्पण्या पाहा आणि बिलाची एकूण रक्कम उपबेरीज व कराशी पडताळा.
Open the flagged page and check the source records before sharing a report.|रिपोर्ट साझा करने से पहले चिह्नित पेज और मूल रिकॉर्ड जाँचें।|अहवाल देण्यापूर्वी चिन्हांकित पान आणि मूळ नोंदी तपासा.
See how the model scores artificial, deepfake and real content.|कृत्रिम, डीपफेक और असली तस्वीर के स्कोर देखें।|कृत्रिम, डीपफेक आणि वास्तविक फोटोचे गुण पहा.
Explore edges and textures. Red areas alone cannot prove manipulation.|किनारे और बनावट देखें। लाल रंग बदलाव का प्रमाण नहीं है।|कडा व पोत पहा. लाल रंग बदलाचा पुरावा नाही.
Select a second copy with matching dimensions to highlight pixel differences.|पिक्सेल का अंतर देखने के लिए समान आकार की दूसरी प्रति चुनें।|पिक्सेलमधील फरक पाहण्यासाठी सारख्या आकाराची दुसरी प्रत निवडा.
PDF detection|PDF जाँच|PDF तपासणी
Video detection|वीडियो जाँच|व्हिडिओ तपासणी
Analyzed in seconds|सेकंडों में जाँच|क्षणात तपासणी
One platform. Three ways to scan.|एक प्लेटफ़ॉर्म। जाँच के तीन तरीके।|एक प्लॅटफॉर्म. तपासणीचे तीन मार्ग.
Two engines power image, video and PDF checks. Video and live camera scans use the image model on individual frames.|दो इंजन तस्वीर, वीडियो और PDF जाँचते हैं। वीडियो और कैमरा फ़्रेम इमेज मॉडल से जाँचे जाते हैं।|दोन इंजिने फोटो, व्हिडिओ आणि PDF तपासतात. व्हिडिओ व कॅमेरा फ्रेमसाठी प्रतिमा मॉडेल वापरले जाते.
AI Image Detector|AI तस्वीर जाँच|AI फोटो तपासणी
AI Video Detector|AI वीडियो जाँच|AI व्हिडिओ तपासणी
AI video detection|AI वीडियो जाँच|AI व्हिडिओ तपासणी
Photo analysis|तस्वीर विश्लेषण|फोटो विश्लेषण
Frame analysis|फ़्रेम विश्लेषण|फ्रेम विश्लेषण
Document analysis|दस्तावेज़ जाँच|कागदपत्र तपासणी
Check a photo for AI generation, explore the texture map and compare it with the original.|तस्वीर के AI संकेत और बनावट जाँचें। मूल से तुलना करें।|फोटोचे AI संकेत आणि पोत तपासा. मूळ फोटोशी तुलना करा.
Review up to 20 frames on a score timeline. Select a timestamp to inspect the footage.|20 फ़्रेम तक के स्कोर देखें। वीडियो देखने के लिए समय चुनें।|20 फ्रेमपर्यंत गुण पाहा. व्हिडिओ पाहण्यासाठी वेळ निवडा.
Analyze an image →|तस्वीर जाँचें →|फोटो तपासा →
Review a video →|वीडियो जाँचें →|व्हिडिओ तपासा →
Inspect a PDF →|PDF जाँचें →|PDF तपासा →
Upload File|फ़ाइल चुनें|फाइल निवडा
Basic Analysis|सामान्य जाँच|सामान्य तपासणी
Paste URL|URL डालें|URL पेस्ट करा
Bulk Analysis|एक साथ जाँच|एकत्र तपासणी
Direct image URL|तस्वीर का सीधा लिंक|फोटोची थेट लिंक
Choose images|तस्वीरें चुनें|फोटो निवडा
Drop up to 10 images here|10 तक तस्वीरें डालें|10 पर्यंत फोटो टाका
Platform|प्लैटफ़ॉर्म|प्लॅटफॉर्म
Resources|संसाधन|संसाधने
History|इतिहास|इतिहास
Video demo|वीडियो डेमो|व्हिडिओ डेमो
Sign in|साइन इन|साइन इन
Use cases|उपयोग|वापर
Case gallery|उदाहरण|उदाहरणे
FAQ and privacy|सवाल और गोपनीयता|प्रश्न व गोपनीयता
How it works|यह कैसे काम करता है|हे कसे काम करते
Media & document analysis|मीडिया और दस्तावेज़ जाँच|मीडिया आणि कागदपत्र तपासणी
Check the evidence|भरोसा करने से पहले|विश्वास ठेवण्यापूर्वी
before you trust it.|सबूत जाँचें।|पुरावे तपासा.
Spot signs of AI manipulation in images and videos. Check PDF invoices for inconsistent totals, annotations and changes to file metadata.|तस्वीरों और वीडियो में AI से किए बदलावों के संकेत खोजें। PDF बिल में राशि, टिप्पणियाँ और मेटाडेटा जाँचें।|फोटो आणि व्हिडिओमध्ये AI ने केलेल्या बदलांचे संकेत शोधा. PDF बिलातील रक्कम, टिप्पण्या आणि मेटाडेटा तपासा.
Analyze media|मीडिया जाँचें|मीडिया तपासा
Check a PDF|PDF जाँचें|PDF तपासा
Your files stay in your browser|फ़ाइलें आपके ब्राउज़र में रहती हैं|फाइल तुमच्या ब्राउझरमध्ये राहते
Expense receipt|खर्च की रसीद|खर्चाची पावती
Source|स्रोत|स्रोत
Metadata|मेटाडेटा|मेटाडेटा
Indicator|संकेत|संकेत
AI metadata present|AI मेटाडेटा मिला|AI मेटाडेटा आढळला
Inconsistent textures|असमान बनावट|विसंगत पोत
Synthetic|कृत्रिम|कृत्रिम
Confidence|विश्वास स्तर|विश्वास पातळी
High|उच्च|उच्च
TruthScan example|TruthScan का उदाहरण|TruthScan चे उदाहरण
Scan with TrustLayer →|TrustLayer से जाँचें →|TrustLayer ने तपासा →
Where fake images and forged documents cost the most|नकली तस्वीरों और जाली दस्तावेज़ों से सबसे ज़्यादा नुकसान कहाँ होता है?|बनावट फोटो आणि कागदपत्रांमुळे सर्वाधिक नुकसान कुठे होते?
Scan this photo →|यह तस्वीर जाँचें →|हा फोटो तपासा →
The platform|प्लैटफ़ॉर्म|प्लॅटफॉर्म
One platform. Two detection engines.|एक प्लेटफ़ॉर्म। दो जाँच इंजन।|एक प्लॅटफॉर्म. दोन तपासणी इंजिने.
AI image detection|AI तस्वीर की पहचान|AI प्रतिमा ओळख
Check a photo, sample video frames or use your camera. See the model score and explore image textures.|तस्वीर, वीडियो फ़्रेम या कैमरे की जाँच करें। स्कोर और बनावट देखें।|फोटो, व्हिडिओ फ्रेम किंवा कॅमेरा तपासा. गुण आणि प्रतिमेचा पोत पाहा.
PDF document analysis|PDF दस्तावेज़ जाँच|PDF कागदपत्र तपासणी
Review metadata, annotations and invoice calculations. Jump to a flagged page to see the amount in context.|मेटाडेटा, टिप्पणियाँ और बिल की गणना जाँचें। चिह्नित पेज पर राशि देखें।|मेटाडेटा, टिप्पण्या आणि बिलाची बेरीज तपासा. चिन्हांकित पानावर रक्कम पाहा.
What are you checking?|आप क्या जाँच रहे हैं?|तुम्ही काय तपासत आहात?
Photos & listings|तस्वीरें और विज्ञापन|फोटो आणि जाहिराती
Review a product photo or social post for synthetic imagery.|उत्पाद की तस्वीर या पोस्ट जाँचें।|उत्पादनाचा फोटो किंवा पोस्ट तपासा.
Invoices & receipts|बिल और रसीदें|बिले आणि पावत्या
Check simple invoice totals and inspect PDF pages for markup.|बिल की राशि और PDF के निशान जाँचें।|बिलाची बेरीज आणि PDF मधील खुणा तपासा.
Video footage|वीडियो|व्हिडिओ
Explore the score timeline and jump to individual frames.|स्कोर और अलग-अलग फ़्रेम देखें।|गुण आणि स्वतंत्र फ्रेम पाहा.
See how the model responds to a live feed without recording it.|बिना रिकॉर्डिंग के कैमरा जाँचें।|रेकॉर्डिंग न करता कॅमेरा तपासा.
Analyze an image|तस्वीर जाँचें|फोटो तपासा
Inspect a PDF|PDF जाँचें|PDF तपासा
Review a video|वीडियो जाँचें|व्हिडिओ तपासा
Open camera tools|कैमरा खोलें|कॅमेरा उघडा
What teams ask before approving a claim|दावा मंज़ूर करने से पहले टीम क्या पूछती है?|दावा मंजूर करण्यापूर्वी संघाचे कोणते प्रश्न असतात?
Fraud review FAQ|धोखाधड़ी जाँच के सवाल|फसवणूक तपासणीचे प्रश्न
AI image detector|AI तस्वीर जाँच|AI फोटो तपासणी
Video detector|वीडियो जाँच|व्हिडिओ तपासणी
PDF document detector|PDF जाँच|PDF तपासणी
Live camera|लाइव कैमरा|थेट कॅमेरा
Live camera analysis|लाइव कैमरा जाँच|थेट कॅमेरा तपासणी
Image|तस्वीर|फोटो
Video|वीडियो|व्हिडिओ
Choose image|तस्वीर चुनें|फोटो निवडा
Choose video|वीडियो चुनें|व्हिडिओ निवडा
Choose PDF|PDF चुनें|PDF निवडा
Start camera|कैमरा चालू करें|कॅमेरा सुरू करा
Drop a PDF here|यहाँ PDF डालें|इथे PDF टाका
Drop an image here|यहाँ तस्वीर डालें|इथे फोटो टाका
Drop a video here|यहाँ वीडियो डालें|इथे व्हिडिओ टाका
Learn more|और जानें|अधिक माहिती
Files stay on your device|फ़ाइल आपके डिवाइस पर रहती है|फाइल तुमच्या उपकरणावर राहते
Media forensics|मीडिया जाँच|मीडिया तपासणी
Scan history|जाँच इतिहास|तपासणी इतिहास
Open scan history|जाँच इतिहास खोलें|तपासणी इतिहास उघडा
This private preview uses your ChatGPT sign-in. No separate TrustLayer password is needed. Your reports stay in this tab.|इस निजी प्रीव्यू में ChatGPT से साइन इन होता है। अलग पासवर्ड की ज़रूरत नहीं है। रिपोर्ट इसी टैब में रहती हैं।|या खाजगी आवृत्तीत ChatGPT ने प्रवेश होतो. वेगळा पासवर्ड लागत नाही. अहवाल याच टॅबमध्ये राहतात.
The video is coming later. Try the interactive receipt walkthrough now.|वीडियो बाद में आएगा। अभी रसीद की जाँच का उदाहरण देखें।|व्हिडिओ नंतर येईल. आता पावती तपासणीचे उदाहरण पाहा.
Analysis guide|जाँच गाइड|तपासणी मार्गदर्शक
Prepare your media|फ़ाइल तैयार करें|फाइल तयार करा
Analyze visual patterns|पैटर्न जाँचें|नमुने तपासा
Interpret the score|स्कोर समझें|गुण समजून घ्या
FAQ|सवाल|प्रश्न
Back to top ↑|ऊपर जाएँ ↑|वर जा ↑
Choose a photo to run TrustLayer’s own analysis. Images from|TrustLayer से जाँचने के लिए तस्वीर चुनें। तस्वीरों का स्रोत|TrustLayer ने तपासण्यासाठी फोटो निवडा. फोटोंचा स्रोत
Analyze image →|तस्वीर जाँचें →|फोटो तपासा →
Damaged delivery|क्षतिग्रस्त सामान|खराब झालेली वस्तू
Vehicle claim|वाहन बीमा दावा|वाहन विमा दावा
Marketplace listing|ऑनलाइन विज्ञापन|ऑनलाइन जाहिरात
Purchase receipt|खरीद की रसीद|खरेदीची पावती
Analyze a photo for signs of AI generation and deepfake edits.|AI और डीपफेक के संकेतों के लिए तस्वीर जाँचें।|AI आणि डीपफेकच्या संकेतांसाठी फोटो तपासा.
Compare model scores across up to 20 sampled frames.|20 फ़्रेम तक के स्कोर की तुलना करें।|20 फ्रेमपर्यंत गुणांची तुलना करा.
Inspect document structure, markup and simple USD or INR invoice totals. This check cannot certify authenticity.|दस्तावेज़ की संरचना और डॉलर या रुपये के बिल की गणना जाँचें। इससे प्रमाणिकता सिद्ध नहीं होती।|रचना आणि डॉलर किंवा रुपयातील बिलाची बेरीज तपासा. यामुळे सत्यता सिद्ध होत नाही.
Score camera frames locally without recording video or audio.|बिना रिकॉर्डिंग के कैमरा फ़्रेम जाँचें।|रेकॉर्डिंग न करता कॅमेरा फ्रेम तपासा.
New scan|नई जाँच|नवीन तपासणी
Cancel|रद्द करें|रद्द करा
Compare|तुलना करें|तुलना करा
Clear history|इतिहास मिटाएँ|इतिहास हटवा
Confirm clear|मिटाने की पुष्टि करें|हटवण्याची पुष्टी करा
Original|मूल|मूळ
Texture map|बनावट मानचित्र|पोत नकाशा
Compare original|मूल से मिलाएँ|मूळशी तुलना करा
Scan report|जाँच रिपोर्ट|तपासणी अहवाल
AI score|AI स्कोर|AI गुण
Save JSON|JSON सहेजें|JSON जतन करा
Print / PDF|प्रिंट / PDF|प्रिंट / PDF`;
  const dict = new Map(words.split("\n").map((t) => [t.split("|")[0], t]));
  const guideTranslations = [
    [
      "लोकल प्रोसेसिंग|स्थानिक प्रक्रिया",
      "ब्राउज़र मॉडल के लिए 224 × 224 पिक्सेल की कॉपी बनाता है। वीडियो से 20 तक फ़्रेम लिए जाते हैं। मूल फ़ाइल अपरिवर्तित रहती है।|ब्राउझर मॉडेलसाठी 224 × 224 पिक्सेलची प्रत तयार करतो. व्हिडिओमधून 20 पर्यंत फ्रेम घेतल्या जातात. मूळ फाइल बदलत नाही.",
      "फ़ाइल चुनें|फाइल निवडा",
    ],
    [
      "तस्वीर का वर्गीकरण|प्रतिमेचे वर्गीकरण",
      "मॉडल पूरी तस्वीर को कृत्रिम, डीपफेक और वास्तविक श्रेणियों में स्कोर देता है। यह बदलाव की जगह या जनरेटर की पहचान नहीं करता।|मॉडेल संपूर्ण फोटोला कृत्रिम, डीपफेक आणि वास्तविक या श्रेणींमध्ये गुण देते. ते बदलाची जागा किंवा जनरेटर ओळखत नाही.",
      "उदाहरण देखें|उदाहरणे पाहा",
    ],
    [
      "रिपोर्ट समझें|अहवाल समजून घ्या",
      "42% कृत्रिम और 18% डीपफेक से 60% AI स्कोर बनता है। यह अनुमान है। वीडियो में अलग-अलग फ़्रेम भी जाँचें।|42% कृत्रिम व 18% डीपफेक मिळून 60% AI गुण होतात. हा अंदाज आहे. व्हिडिओच्या स्वतंत्र फ्रेमही तपासा.",
      "इतिहास देखें|इतिहास पाहा",
    ],
    [
      "PDF की जाँच|PDF तपासणी",
      "हर पेज के पाठ, तस्वीरें और टिप्पणियाँ जाँची जाती हैं। सरल बिलों में डॉलर और रुपये की गणना जाँची जाती है। अलग तारीखें जालसाज़ी का प्रमाण नहीं हैं।|प्रत्येक पानावरील मजकूर, प्रतिमा आणि टिप्पण्या तपासल्या जातात. साध्या बिलात रुपये किंवा डॉलरची बेरीज तपासली जाते. वेगवेगळ्या तारखा फसवणुकीचा पुरावा नाहीत.",
      "PDF जाँचें|PDF तपासा",
    ],
  ];
  chapters.forEach((row, i) =>
    row.forEach((word, j) =>
      dict.set(word, word + "|" + guideTranslations[i][j]),
    ),
  );
  const source = new WeakMap();
  function translate(root) {
    const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = nodes.nextNode())) {
      if (
        n.parentElement.closest(
          "script,style,#logs,#comparison,#name,#documentReport,select,#questions,#sectors",
        )
      )
        continue;
      const text = n.data.trim(),
        prev = source.get(n);
      const base = prev?.seen === text ? prev.base : text;
      if (!dict.has(base)) continue;
      const next = choose(dict.get(base));
      source.set(n, { base, seen: next });
      if (text !== next) n.data = n.data.replace(text, next);
    }
  }
  function update() {
    document.documentElement.lang = lang;
    industry();
    questions();
    playback();
    translate(document.body);
  }
  $("language").onchange = () => {
    lang = $("language").value;
    try {
      localStorage.trustLang = lang;
    } catch {}
    update();
  };
  update();
  new MutationObserver((changes) => {
    if (lang === "en") return;
    for (const { target } of changes)
      if (target.nodeType === 1) translate(target);
  }).observe(document.body, { childList: true, subtree: true });
  if (location.hash === "#faq") $("faq").scrollIntoView();
})();
