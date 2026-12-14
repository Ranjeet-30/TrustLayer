(() => {
  const t = (s) =>
    s.split("|")[["en", "hi", "mr"].indexOf(document.documentElement.lang)] ||
    s.split("|")[0];
  const pdfCases = [
    [
      "Expense fraud|खर्च में धोखा|खर्चातील फसवणूक",
      "A receipt shows a higher total than the subtotal plus tax. Check whether an extra charge explains the difference.|कुल रकम अधिक है। अतिरिक्त शुल्क की जाँच करें।|एकूण रक्कम जास्त आहे. अतिरिक्त शुल्क तपासा.",
      3,
    ],
    [
      "Claims fraud|झूठे दावे|खोटे दावे",
      "Review markup over a delivery term or amount. Request the original agreement to confirm what changed.|शर्तों पर चिह्न देखें और मूल अनुबंध से मिलाएँ।|अटींवरील खुणा पाहा आणि मूळ करार तपासा.",
      4,
    ],
    [
      "Identity documents|पहचान दस्तावेज़|ओळखपत्रे",
      "Inspect marked fields and verify details with the issuer. A PDF scan cannot confirm identity.|चिह्नित फ़ील्ड जारीकर्ता से जाँचें। PDF से पहचान पक्की नहीं होती।|खुणा तपासा आणि जारीकर्त्याशी संपर्क साधा. PDF वरून ओळख सिद्ध होत नाही.",
      1,
    ],
    [
      "Credentials and records|प्रमाणपत्र और रिकॉर्ड|प्रमाणपत्रे आणि नोंदी",
      "Check file dates and added annotations. Confirm the record directly with the institution.|तारीख और टिप्पणियाँ देखें। संस्था से पुष्टि करें।|तारखा आणि टिप्पण्या तपासा. संस्थेकडून खात्री करा.",
      2,
    ],
  ];
  const people = [
    [
      "Fraud and risk teams|धोखाधड़ी जाँच टीम|फसवणूक तपासणी",
      "Check a claim photo against the original before authorizing a payment.|भुगतान से पहले मूल तस्वीर से मिलाएँ।|पैसे देण्यापूर्वी मूळ फोटो तपासा.",
      "image",
    ],
    [
      "Identity verification|पहचान जाँच|ओळख तपासणी",
      "Review unusual portrait scores and request a fresh capture when needed.|ज़रूरत पर नई तस्वीर माँगें।|आवश्यकतेनुसार नवीन फोटो मागा.",
      "live",
    ],
    [
      "Marketplace moderators|बाज़ार समीक्षक|बाजार समीक्षक",
      "Compare a seller’s product photo with a second view of the same item.|उत्पाद की दो तस्वीरें मिलाएँ।|एकाच वस्तूचे दोन फोटो तपासा.",
      "image",
    ],
    [
      "Security teams|सुरक्षा टीम|सुरक्षा पथक",
      "Review a suspicious video request and confirm the sender through another channel.|संदिग्ध वीडियो भेजने वाले की अलग माध्यम से पुष्टि करें।|संशयास्पद व्हिडिओ पाठवणाऱ्याची दुसऱ्या माध्यमातून खात्री करा.",
      "video",
    ],
    [
      "Legal and compliance teams|कानूनी टीम|कायदा विभाग",
      "Keep the original file and attach the report to your review notes.|मूल फ़ाइल और रिपोर्ट साथ रखें।|मूळ फाइल आणि अहवाल जतन करा.",
      "pdf",
    ],
    [
      "Newsrooms and publishers|समाचार और प्रकाशन|वृत्तमाध्यमे",
      "Inspect high-scoring frames before publishing a submitted clip.|प्रकाशन से पहले अधिक स्कोर वाले फ़्रेम देखें।|प्रकाशनापूर्वी जास्त गुणांच्या फ्रेम पाहा.",
      "video",
    ],
  ];
  const tools = [
    [
      "image",
      "AI image detector|AI तस्वीर जाँच|AI फोटो तपासणी",
      "Check textures, compare originals or scan a batch.|बनावट या कई तस्वीरें जाँचें।|पोत किंवा अनेक फोटो तपासा.",
    ],
    [
      "pdf",
      "PDF document detector|PDF जाँच|PDF तपासणी",
      "Review totals, metadata and document markup.|रकम, मेटाडेटा और टिप्पणियाँ जाँचें।|रक्कम, मेटाडेटा आणि टिप्पण्या तपासा.",
    ],
    [
      "deepfake",
      "Deepfake detector|डीपफेक जाँच|डीपफेक तपासणी",
      "Check images and video frames for signs of manipulation.|तस्वीर और वीडियो फ़्रेम जाँचें।|फोटो आणि व्हिडिओ फ्रेम तपासा.",
    ],
    [
      "live",
      "Live camera|लाइव कैमरा|थेट कॅमेरा",
      "Score camera frames without recording.|बिना रिकॉर्डिंग कैमरा जाँचें।|रेकॉर्डिंग न करता कॅमेरा तपासा.",
    ],
  ];
  const protection = [
    [
      "Prevent overpayment|अधिक भुगतान रोकें|जास्त देयक टाळा",
      "Recalculate the invoice total before releasing funds.|भुगतान से पहले कुल जोड़ें।|पैसे देण्यापूर्वी बेरीज तपासा.",
    ],
    [
      "Protect customer trust|ग्राहकों का भरोसा|ग्राहकांचा विश्वास",
      "Ask for clarification before rejecting a legitimate expense.|दावा ठुकराने से पहले पुष्टि करें।|दावा नाकारण्यापूर्वी खात्री करा.",
    ],
    [
      "Keep a review trail|जाँच रिकॉर्ड रखें|नोंद ठेवा",
      "Export the findings together with the page numbers.|पेज नंबर सहित रिपोर्ट सहेजें।|पान क्रमांकांसह अहवाल जतन करा.",
    ],
    [
      "Focus the review|ज़रूरी पेज जाँचें|महत्त्वाची पाने तपासा",
      "Jump to a marked page and read the surrounding text.|चिह्नित पेज का संदर्भ देखें।|खुणा असलेल्या पानाचा संदर्भ वाचा.",
    ],
    [
      "Confirm the source|स्रोत की पुष्टि|स्रोत पडताळा",
      "Verify signatures and credentials with the issuer.|हस्ताक्षर जारीकर्ता से मिलाएँ।|जारीकर्त्याकडून स्वाक्षरी पडताळा.",
    ],
  ];
  const features = [
    [
      "Deepfake score|डीपफेक स्कोर|डीपफेक गुण",
      "See the deepfake category separately from the overall AI score. A high score calls for review.|डीपफेक और कुल AI स्कोर अलग देखें।|डीपफेक व एकूण AI गुण स्वतंत्र पाहा.",
    ],
    [
      "Frame timeline|फ़्रेम समयरेखा|फ्रेम कालरेषा",
      "Select a timestamp to see the sampled frame and both scores. Brief edits can fall between samples.|समय चुनकर दोनों स्कोर देखें। छोटे बदलाव छूट सकते हैं।|वेळ निवडून दोन्ही गुण पाहा. लहान बदल सुटू शकतात.",
    ],
    [
      "Photo comparison|तस्वीर की तुलना|फोटो तुलना",
      "Use a texture map or compare an aligned original to find changed pixels.|बनावट देखें या मूल से तुलना करें।|पोत पाहा किंवा मूळशी तुलना करा.",
    ],
  ];
  const models =
    "AnimateDiff|CogVideo|Colossyan|D-ID|DeepBrain AI|Descript|Google Veo|Grok Imagine|Hailuo|HeyGen|Hunyuan Video|InVideo AI|Kling AI|LeiaPix|Luma Dream Machine|Meta Make-A-Video|OpenAI Sora|Pictory|Pika|Runway|Stable Video Diffusion|Synthesys|Wan|Zeroscope".split(
      "|",
    );
  const icon = (k) =>
    '<svg viewBox="0 0 24 24"><use href="#i-' +
    (k === "deepfake" ? "video" : k) +
    '"/></svg>';
  function cards(items) {
    return (
      '<div class="featureGrid">' +
      items
        .map(
          ([a, b, k], i) =>
            "<article>" +
            (k ? icon(k) : "<small>0" + (i + 1) + "</small>") +
            "<h3>" +
            t(a) +
            "</h3><p>" +
            t(b) +
            "</p></article>",
        )
        .join("") +
      "</div>"
    );
  }
  function related(skip) {
    return (
      '<div class="wrap related"><h2>' +
      t("Discover more detection tools|अन्य जाँच टूल|इतर तपासणी साधने") +
      '</h2><div class="featureGrid">' +
      tools
        .filter((x) => x[0] !== skip)
        .map(
          ([k, a, b]) =>
            '<a href="#' +
            k +
            '">' +
            icon(k) +
            "<h3>" +
            t(a) +
            " ↗</h3><p>" +
            t(b) +
            "</p></a>",
        )
        .join("") +
      "</div></div>"
    );
  }
  function render() {
    $("pdfMore").innerHTML =
      `<div class="riskBand"><div class="wrap"><h2>${t("How forged PDFs can slip through|जाली PDF में क्या छूट सकता है|बनावट PDF मधील धोके")}</h2><p>${t("Try four fictional documents. The scanner flags selected inconsistencies. A clean report cannot rule out forgery.|चार उदाहरण जाँचें। साफ रिपोर्ट भी सत्यता का प्रमाण नहीं है।|चार उदाहरणे तपासा. स्वच्छ अहवाल म्हणजे सत्यतेचा पुरावा नाही.")}</p><div class="riskGrid">${pdfCases.map(([a, b, i]) => '<button data-doc="' + i + '"><img alt="" src="examples/doc' + i + '.png"><span><b>' + t(a) + "</b><span>" + t(b) + "</span><strong>" + t("Scan example →|उदाहरण जाँचें →|उदाहरण तपासा →") + "</strong></span></button>").join("")}</div></div></div>
 <div class="wrap safeguards"><h2>${t("Stop fraud in its many forms|अलग-अलग तरह का धोखा रोकें|विविध प्रकारची फसवणूक थांबवा")}</h2>${cards(protection)}<a class="primary" href="#pdf">${t("Check a PDF|PDF जाँचें|PDF तपासा")}</a></div>${related("pdf")}`;
    all("[data-doc]").forEach(
      (b) =>
        (b.onclick = () =>
          $("pdfThumbs").children[Number(b.dataset.doc)].click()),
    );
    $("deepStory").innerHTML =
      `<div class="wrap"><h2>${t("Who needs deepfake detection?|डीपफेक जाँच किसके लिए है?|डीपफेक तपासणी कोणासाठी?")}</h2>${cards(people)}</div>
 <div class="generators"><div class="wrap"><h2>${t("AI videos you can check with TrustLayer|TrustLayer से AI वीडियो जाँचें|TrustLayer ने AI व्हिडिओ तपासा")}</h2><p>${t("Try an MP4 or WebM export from these tools. TrustLayer scores sampled frames. It cannot identify the generator, and accuracy has not been tested for every model.|MP4 या WebM की फ़्रेम जाँचें। जनरेटर की पहचान नहीं होती और हर मॉडल की सटीकता नहीं जाँची गई है।|MP4 किंवा WebM च्या फ्रेम तपासा. जनरेटर ओळखता येत नाही आणि प्रत्येक मॉडेलची अचूकता तपासलेली नाही.")}</p><div class="models">${models.map((m) => "<span>" + m + "</span>").join("")}</div><a class="primary" href="#deepfake">${t("Review a video|वीडियो जाँचें|व्हिडिओ तपासा")}</a></div></div>
 ${related("deepfake")}<div class="riskBand"><div class="wrap"><h2>${t("Advanced deepfake and synthetic media detection|उन्नत डीपफेक और कृत्रिम मीडिया जाँच|प्रगत डीपफेक आणि कृत्रिम माध्यम तपासणी")}</h2>${cards(features)}<div class="storyActions"><a href="#deepfake" class="primary">${t("Review a video|वीडियो जाँचें|व्हिडिओ तपासा")}</a><a href="#deep-image" class="outline">${t("Analyze an image|तस्वीर जाँचें|फोटो तपासा")}</a></div></div></div>`;
  }
  render();
  $("language").addEventListener("change", render);
})();
