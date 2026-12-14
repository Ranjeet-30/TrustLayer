(() => {
  const root = $("imageStory");
  const tr = (str) =>
    str.split("|")[["en", "hi", "mr"].indexOf(document.documentElement.lang)] ||
    str.split("|")[0];
  const features = [
    [
      "AI-generated images|AI से बनी तस्वीरें|AI ने तयार केलेले फोटो",
      "Check for patterns the model associates with generated photos and receipts.|तस्वीर और रसीद में AI के संकेत जाँचें।|फोटो आणि पावतीमधील AI चे संकेत तपासा.",
    ],
    [
      "Deepfake signals|डीपफेक के संकेत|डीपफेकचे संकेत",
      "See the deepfake score separately when reviewing portraits and profile photos.|प्रोफ़ाइल फ़ोटो का अलग डीपफेक स्कोर देखें।|प्रोफाइल फोटोचे स्वतंत्र डीपफेक गुण पहा.",
    ],
    [
      "Changes between copies|दो प्रतियों में बदलाव|दोन प्रतींमधील बदल",
      "Compare aligned copies to highlight pixel differences caused by edits or compression.|दो समान आकार की प्रतियों के पिक्सेल का अंतर देखें।|समान आकाराच्या प्रतींतील पिक्सेलचा फरक पहा.",
    ],
    [
      "Texture heatmap|बनावट का हीटमैप|पोताचा नकाशा",
      "Switch between the original and a map of fine detail. Red areas include text and sharp edges.|मूल और नक्शा बदलकर देखें। अक्षर और किनारे लाल भी दिखते हैं।|मूळ फोटो आणि नकाशा पाहा. अक्षरे व कडा लाल दिसू शकतात.",
    ],
    [
      "AI score breakdown|AI स्कोर का विवरण|AI गुणांचा तपशील",
      "See the artificial, deepfake and real scores for each image you scan.|हर तस्वीर के कृत्रिम, डीपफेक और असली स्कोर देखें।|प्रत्येक फोटोचे कृत्रिम, डीपफेक आणि वास्तविक गुण पहा.",
    ],
    [
      "Scan history and reports|इतिहास और रिपोर्ट|इतिहास व अहवाल",
      "Compare two reports, save the results as JSON or print a PDF from this tab.|दो रिपोर्ट मिलाएँ, JSON सहेजें या PDF प्रिंट करें।|दोन अहवालांची तुलना करा, JSON जतन करा किंवा PDF छापा.",
    ],
  ];
  const industries = [
    [
      "Delivery & marketplaces|डिलीवरी और बाज़ार|वितरण आणि बाजार",
      "examples/delivery-marketplace.webp",
      "A customer sends a photo of an incomplete order. What arrived?|ग्राहक ने अधूरे ऑर्डर की फोटो भेजी है। क्या पहुँचा था?|ग्राहकाने अपूर्ण ऑर्डरचा फोटो पाठवला. काय पोहोचले?",
      "Compare the image with the packing photo and check the order details before issuing a refund.|रिफंड से पहले पैकिंग की फोटो और ऑर्डर जाँचें।|परताव्यापूर्वी पॅकिंगचा फोटो आणि ऑर्डर तपासा.",
    ],
    [
      "Healthcare|स्वास्थ्य सेवा|आरोग्य सेवा",
      "examples/3.webp",
      "A photo arrives without a clear record of where it came from.|तस्वीर का स्रोत स्पष्ट नहीं है।|फोटोचा स्रोत स्पष्ट नाही.",
      "Request the original through an approved channel. A texture map cannot establish a medical fact.|स्वीकृत माध्यम से मूल तस्वीर माँगें। नक्शे से चिकित्सा निष्कर्ष नहीं निकलता।|मान्य माध्यमातून मूळ फोटो मागा. नकाशातून वैद्यकीय निष्कर्ष काढता येत नाही.",
    ],
    [
      "Financial services|वित्तीय सेवाएँ|वित्तीय सेवा",
      "assets/images/receipt.webp",
      "The receipt amount differs from an expense claim.|रसीद और दावे की राशि अलग है।|पावती आणि दाव्याची रक्कम वेगळी आहे.",
      "Look at the figures and compare them with the payment record. Ask for the original invoice.|भुगतान रिकॉर्ड से मिलाएँ और मूल बिल माँगें।|व्यवहाराशी तुलना करून मूळ बिल मागा.",
    ],
    [
      "E-commerce|ई-कॉमर्स|ई-कॉमर्स",
      "assets/images/5.webp",
      "A product listing shows a pristine item at an unusually low price.|उत्पाद की कीमत असामान्य रूप से कम है।|वस्तूची किंमत असामान्यपणे कमी आहे.",
      "Check the photo and ask the seller for another angle showing the same item.|तस्वीर जाँचें और दूसरे कोण की तस्वीर माँगें।|फोटो तपासा आणि दुसऱ्या कोनातून घेतलेला फोटो मागा.",
    ],
    [
      "Identity checks|पहचान जाँच|ओळख तपासणी",
      "examples/fake_id.jpg",
      "A submitted ID looks different from a previous copy.|पहचान पत्र पहले की प्रति से अलग है।|ओळखपत्र आधीच्या प्रतीपेक्षा वेगळे दिसते.",
      "Compare the two copies and confirm details with the issuer. A score alone cannot verify identity.|प्रतियाँ मिलाएँ और जारीकर्ता से पुष्टि करें। केवल स्कोर पहचान का प्रमाण नहीं है।|प्रती तपासा व जारीकर्त्याकडून खात्री करा. गुण ओळख सिद्ध करत नाहीत.",
    ],
  ];
  const models = [
    "Adobe Firefly",
    "Artbreeder",
    "Bing Image Creator",
    "Canva Magic Studio",
    "ChatGPT Images",
    "Craiyon",
    "FLUX",
    "Grok Imagine",
    "Ideogram",
    "ImagineArt",
    "Imagen",
    "Jasper Art",
    "Krea AI",
    "Leonardo.Ai",
    "Meta AI",
    "Midjourney",
    "Nano Banana",
    "Nano Banana Pro",
    "Recraft",
    "Runway",
    "Seedream",
    "Stable Diffusion",
  ];
  const more = [
    [
      "video",
      "Deepfake detector|डीपफेक जाँच|डीपफेक तपासणी",
      "Review scores across up to 20 frames and jump to a timestamp.|20 फ़्रेम तक के स्कोर देखें और समय चुनें।|20 फ्रेमचे गुण तपासा आणि वेळ निवडा.",
    ],
    [
      "pdf",
      "PDF document detector|PDF दस्तावेज़ जाँच|PDF तपासणी",
      "Inspect invoice totals, annotations and document metadata.|बिल का कुल, टिप्पणियाँ और मेटाडेटा जाँचें।|बिलाची बेरीज, टिप्पण्या आणि मेटाडेटा तपासा.",
    ],
    [
      "live",
      "Live camera|लाइव कैमरा|थेट कॅमेरा",
      "Check camera frames in real time without recording video or audio.|बिना रिकॉर्डिंग के कैमरा फ़्रेम जाँचें।|रेकॉर्डिंग न करता कॅमेरा फ्रेम तपासा.",
    ],
  ];
  let chosen = 0,
    split = 50;
  function draw() {
    const t = tr;
    function tiles(start) {
      return (
        '<div class="featureGrid">' +
        features
          .slice(start, start + 3)
          .map(([head, body], k) => {
            const i = k + start;
            const art =
              i < 3
                ? '<img loading="lazy" alt="" src="examples/iv-' +
                  (i + 1) +
                  '.webp">'
                : i === 3
                  ? '<img id="textureSrc" alt="" src="assets/images/receipt.webp"><canvas id="texturePreview"></canvas>'
                  : i === 4
                    ? '<div class="miniScores"><small>' +
                      t("Example report|उदाहरण रिपोर्ट|नमुना अहवाल") +
                      "</small>" +
                      ["Artificial", "Deepfake", "Real"]
                        .map(
                          (v, n) =>
                            "<div>" +
                            v +
                            " <b>" +
                            [42, 18, 40][n] +
                            '%</b><i style="width:' +
                            [42, 18, 40][n] +
                            '%"></i></div>',
                        )
                        .join("") +
                      "</div>"
                    : '<div class="miniHistory"><strong>' +
                      t("Scan history|जाँच इतिहास|तपासणी इतिहास") +
                      "</strong><span>01　 " +
                      t("Compare|तुलना|तुलना") +
                      "</span><span>02　 Save JSON</span><span>03　 Print / PDF</span></div>";
            return (
              '<article><div class="featureArt">' +
              art +
              "</div><h4>" +
              t(head) +
              "</h4><p>" +
              t(body) +
              "</p></article>"
            );
          })
          .join("") +
        "</div>"
      );
    }
    root.innerHTML = `<div class="wrap proof"><h2>${t("Image verification in real time and in batches|लाइव और एक साथ कई तस्वीरों की जाँच|थेट आणि एकत्रित फोटो तपासणी")}</h2>
<p>${t("Check a live camera feed, inspect one image or scan up to ten images in a batch. Processing speed depends on your device.|लाइव कैमरा, एक तस्वीर या एक साथ दस तस्वीरें जाँचें। गति डिवाइस पर निर्भर है।|कॅमेरा, एक फोटो किंवा दहा फोटो एकत्र तपासा. वेग उपकरणावर अवलंबून आहे.")}</p>
<h3>${t("What we detect|हम क्या पहचानते हैं|आम्ही काय ओळखतो")}</h3>${tiles(0)}
<h3>${t("What you get|आपको क्या मिलता है|तुम्हाला काय मिळते")}</h3>${tiles(3)}
<div class="storyActions"><a class="primary" href="#image">${t("Analyze an image|तस्वीर जाँचें|फोटो तपासा")}</a><button class="outline" id="openBulk">${t("Bulk Analysis|एक साथ जाँच|एकत्र तपासणी")}</button><button class="outline" id="openHistory">${t("View history|इतिहास देखें|इतिहास पाहा")}</button></div></div>
<div class="audience"><div class="wrap"><h2>${t("Who needs AI image detection?|AI तस्वीर जाँच किसके लिए है?|AI फोटो तपासणी कोणासाठी आहे?")}</h2>
<div id="audTabs">${industries.map(([name], i) => '<button aria-pressed="' + (i === chosen) + '">' + t(name) + "</button>").join("")}</div>
<div class="compareExample"><div><div id="comparisonImage"><img id="usePhoto" alt=""><canvas id="useMap"></canvas><span>${t("Original|मूल|मूळ")}</span><span>${t("Texture map|बनावट मानचित्र|पोत नकाशा")}</span><i></i><input type="range" id="reveal" min="0" max="100" value="${split}" aria-label="${t("Original image width|मूल तस्वीर की चौड़ाई|मूळ फोटोची रुंदी")}"></div>
<small>${t("Drag to compare. Texture alone cannot prove an edit.|तुलना के लिए खींचें। बनावट बदलाव का प्रमाण नहीं है।|तुलनेसाठी ओढा. पोत बदलाचा पुरावा नाही.")}</small></div>
<div aria-live="polite"><h3 id="audTitle"></h3><h4>${t("Challenge|चुनौती|आव्हान")}</h4><p id="audProblem"></p><h4>${t("How to check|कैसे जाँचें|कसे तपासावे")}</h4><p id="audAction"></p><button class="primary" id="scanCase">${t("Analyze this example →|उदाहरण जाँचें →|उदाहरण तपासा →")}</button></div></div>
<small>${t("Example imagery from|उदाहरणों का स्रोत|उदाहरणांचा स्रोत")} <a href="https://truthscan.com/ai-image-detector">TruthScan</a></small></div></div>
<div class="generators"><div class="wrap"><h2>${t("AI image generators you can test|इन AI टूल की तस्वीरें जाँचें|या AI साधनांचे फोटो तपासा")}</h2>
<p>${t("Upload a JPG, PNG or WebP from any of these tools. TrustLayer checks the image for AI signals. It cannot identify the generator, and accuracy has not been validated for each tool.|इन टूल की JPG, PNG या WebP जाँचें। मॉडल जनरेटर की पहचान नहीं करता। हर टूल की सटीकता का परीक्षण बाकी है।|या साधनांतील JPG, PNG किंवा WebP तपासा. मॉडेल जनरेटर ओळखत नाही. प्रत्येक साधनासाठी अचूकतेची चाचणी बाकी आहे.")}</p>
<div class="models">${models.map((x) => "<span>" + x + "</span>").join("")}</div><button class="primary" id="testImage">${t("Choose an image|तस्वीर चुनें|फोटो निवडा")}</button></div></div>
<div class="wrap related"><h2>${t("Discover more detection tools|अन्य जाँच टूल|इतर तपासणी साधने")}</h2><div class="featureGrid">${more.map(([id, title, desc]) => '<a href="#' + (id === "video" ? "deepfake" : id) + '"><svg viewBox="0 0 24 24"><use href="#i-' + id + '"/></svg><h3>' + t(title) + " ↗</h3><p>" + t(desc) + "</p></a>").join("")}</div></div>`;
    const photo = $("usePhoto"),
      range = $("reveal");
    function paint(pic, c) {
      if (!pic.naturalWidth) return;
      const grid = document.createElement("canvas");
      paintTexture(pic, grid);
      c.width = pic.naturalWidth;
      c.height = pic.naturalHeight;
      c.getContext("2d").drawImage(grid, 0, 0, c.width, c.height);
    }
    $("textureSrc").onload = () => paint($("textureSrc"), $("texturePreview"));
    if ($("textureSrc").complete) $("textureSrc").onload();
    range.oninput = () => {
      split = range.value;
      $("comparisonImage").style.setProperty("--clip", split + "%");
    };
    range.oninput();
    function select(i) {
      chosen = i;
      const [name, src, problem, action] = industries[i];
      all("#audTabs button").forEach((el, n) =>
        el.setAttribute("aria-pressed", n === i),
      );
      $("audTitle").textContent = photo.alt = t(name);
      $("audProblem").textContent = t(problem);
      $("audAction").textContent = t(action);
      $("useMap").hidden = true;
      photo.onload = () => {
        if (!photo.isConnected) return;
        paint(photo, $("useMap"));
        $("useMap").hidden = false;
      };
      photo.src = src;
    }
    all("#audTabs button").forEach((b, i) => (b.onclick = () => select(i)));
    select(chosen);
    $("openHistory").onclick = () => $("historyBtn").click();
    function landing() {
      selectTool("image");
      view();
    }
    $("openBulk").onclick = () => {
      landing();
      pickInput("bulk");
    };
    $("testImage").onclick = () => {
      landing();
      $("choose").click();
    };
    $("scanCase").onclick = async () => {
      const [, src] = industries[chosen];
      selectTool("image");
      view("scan");
      const token = active;
      try {
        const res = await fetch(src);
        if (!res.ok) throw Error("Image unavailable");
        const blob = await res.blob();
        if (active === token)
          scan(
            new File([blob], src.split("/").pop(), {
              type: src.endsWith("jpg") ? "image/jpeg" : "image/webp",
            }),
          );
      } catch (e) {
        failed(e, token);
      }
    };
  }
  let locale;
  function refresh() {
    if (!root.hidden && locale !== document.documentElement.lang) {
      draw();
      locale = document.documentElement.lang;
    }
  }
  document.addEventListener("toolchange", refresh);
  $("language").addEventListener("change", refresh);
  refresh();
})();
