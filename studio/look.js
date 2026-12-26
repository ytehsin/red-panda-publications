/* Red Panda Studio — the pictures beside the choices: the sample page in step 2, and the
 * author's own cover in steps 4 and 7. Nothing here is sent to the engine.
 *
 * Uses the globals of app.html: typeset, coverState, coverColours, buildCoverArt().
 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var get = function (k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };

  // ── step 2: a sample page ─────────────────────────────────────────────
  // All out of copyright: Ghalib, Premchand (Idgah), Blake (Auguries of Innocence), Stevenson (Jekyll and Hyde).
  var POEMS = {
    hi: ['मिर्ज़ा ग़ालिब', [['दिल-ए-नादाँ तुझे हुआ क्या है', 'आख़िर इस दर्द की दवा क्या है'], ['हम हैं मुश्ताक़ और वो बे-ज़ार', 'या इलाही ये माजरा क्या है'],
      ['मैं भी मुँह में ज़बान रखता हूँ', 'काश पूछो कि मुद्दआ क्या है'], ['जब कि तुझ बिन नहीं कोई मौजूद', 'फिर ये हंगामा ऐ ख़ुदा क्या है'],
      ['ये परी-चेहरा लोग कैसे हैं', 'ग़म्ज़ा ओ इश्वा ओ अदा क्या है'], ['शिकन-ए-ज़ुल्फ़-ए-अंबरीं क्यूँ है', 'निगह-ए-चश्म-ए-सुरमा सा क्या है'],
      ['सब्ज़ा ओ गुल कहाँ से आए हैं', 'अब्र क्या चीज़ है हवा क्या है'], ['हम को उन से वफ़ा की है उम्मीद', 'जो नहीं जानते वफ़ा क्या है'],
      ['हाँ भला कर तिरा भला होगा', 'और दरवेश की सदा क्या है'], ['जान तुम पर निसार करता हूँ', 'मैं नहीं जानता दुआ क्या है']]],
    ur: ['مرزا غالب', [['دلِ ناداں تجھے ہوا کیا ہے', 'آخر اس درد کی دوا کیا ہے'], ['ہم ہیں مشتاق اور وہ بیزار', 'یا الٰہی یہ ماجرا کیا ہے'],
      ['میں بھی منہ میں زبان رکھتا ہوں', 'کاش پوچھو کہ مدعا کیا ہے'], ['جب کہ تجھ بن نہیں کوئی موجود', 'پھر یہ ہنگامہ اے خدا کیا ہے'],
      ['یہ پری چہرہ لوگ کیسے ہیں', 'غمزہ و عشوہ و ادا کیا ہے'], ['شکنِ زلفِ عنبریں کیوں ہے', 'نگہِ چشمِ سرمہ سا کیا ہے'],
      ['سبزہ و گل کہاں سے آئے ہیں', 'ابر کیا چیز ہے ہوا کیا ہے'], ['ہم کو ان سے وفا کی ہے امید', 'جو نہیں جانتے وفا کیا ہے'],
      ['ہاں بھلا کر ترا بھلا ہوگا', 'اور درویش کی صدا کیا ہے'], ['جان تم پر نثار کرتا ہوں', 'میں نہیں جانتا دعا کیا ہے']]],
    en: ['William Blake', [['To see a World in a Grain of Sand', 'And a Heaven in a Wild Flower,'], ['Hold Infinity in the palm of your hand', 'And Eternity in an hour.'],
      ['A Robin Redbreast in a Cage', 'Puts all Heaven in a Rage.'], ['A dove-house fill’d with doves and pigeons', 'Shudders Hell through all its regions.'],
      ['A dog starv’d at his master’s gate', 'Predicts the ruin of the State.'], ['A horse misus’d upon the road', 'Calls to Heaven for human blood.'],
      ['Each outcry of the hunted hare', 'A fibre from the brain does tear.'], ['A skylark wounded in the wing,', 'A cherubim does cease to sing.'],
      ['Every wolf’s and lion’s howl', 'Raises from Hell a human soul.'], ['The wild deer, wandering here and there,', 'Keeps the human soul from care.']]]
  };
  var PROSE = {
    hi: ['रमज़ान के पूरे तीस रोज़ों के बाद ईद आयी है। कितना मनोहर, कितना सुहावना प्रभात है। वृक्षों पर अजीब हरियाली है, खेतों में कुछ अजीब रौनक है, आसमान पर कुछ अजीब लालिमा है। आज का सूर्य देखो, कितना प्यारा, कितना शीतल है, यानी संसार को ईद की बधाई दे रहा है। गाँव में कितनी हलचल है। ईदगाह जाने की तैयारियाँ हो रही हैं। किसी के कुरते में बटन नहीं है, पड़ोस के घर में सुई-धागा लेने दौड़ा जा रहा है। किसी के जूते कड़े हो गए हैं, उनमें तेल डालने के लिए तेली के घर पर भागा जाता है। जल्दी-जल्दी बैलों को सानी-पानी दे दें। ईदगाह से लौटते-लौटते दोपहर हो जाएगी।',
      'लड़के सबसे ज़्यादा प्रसन्न हैं। किसी ने एक रोज़ा रखा है, वह भी दोपहर तक, किसी ने वह भी नहीं, लेकिन ईदगाह जाने की ख़ुशी उनके हिस्से की चीज़ है। रोज़े बड़े-बूढ़ों के लिए होंगे। इनके लिए तो ईद है। रोज़ ईद का नाम रटते थे, आज वह आ गयी। अब जल्दी पड़ी है कि लोग ईदगाह क्यों नहीं चलते। इन्हें गृहस्थी की चिन्ताओं से क्या प्रयोजन! सेवैयों के लिए दूध और शक्कर घर में है या नहीं, इनकी बला से, ये तो सेवैयाँ खायेंगे।'],
    ur: ['رمضان کے پورے تیس روزوں کے بعد آج عید آئی۔ کتنی سہانی اور رنگین صبح ہے۔ درختوں پر کچھ عجیب ہریاول ہے۔ کھیتوں میں کچھ عجیب رونق ہے۔ آسمان پر کچھ عجیب فضا ہے۔ آج کا آفتاب دیکھ کتنا پیارا ہے گویا دنیا کو عید کی خوشی پر مبارکباد دے رہا ہے۔ گاؤں میں کتنی چہل پہل ہے۔ عید گاہ جانے کی دھوم ہے۔ کسی کے کرتے میں بٹن نہیں ہیں تو سوئی تاگا لینے دوڑے جا رہا ہے۔ کسی کے جوتے سخت ہو گئے ہیں۔ اسے تیل اور پانی سے نرم کر رہا ہے۔',
      'جلدی جلدی بیلوں کو سانی پانی دے دیں۔ عید گاہ سے لوٹتے لوٹتے دوپہر ہو جائے گی۔ لڑکے سب سے زیادہ خوش ہیں۔ عید گاہ جانے کی خوشی ان کا حصہ ہے۔ روزے بڑے بوڑھوں کے لیے ہوں گے۔ بچوں کے لیے تو عید ہے۔'],
    en: ['Mr. Utterson the lawyer was a man of a rugged countenance that was never lighted by a smile; cold, scanty and embarrassed in discourse; backward in sentiment; lean, long, dusty, dreary and yet somehow lovable. At friendly meetings, and when the wine was to his taste, something eminently human beaconed from his eye; something indeed which never found its way into his talk, but which spoke not only in these silent symbols of the after-dinner face, but more often and loudly in the acts of his life.',
      'He was austere with himself; drank gin when he was alone, to mortify a taste for vintages; and though he enjoyed the theatre, had not crossed the doors of one for twenty years. But he had an approved tolerance for others; sometimes wondering, almost with envy, at the high pressure of spirits involved in their misdeeds; and in any extremity inclined to help rather than to reprove.',
      'No doubt the feat was easy to Mr. Utterson; for he was undemonstrative at the best, and even his friendship seemed to be founded in a similar catholicity of good-nature. It is the mark of a modest man to accept his friendly circle ready-made from the hands of opportunity; and that was the lawyer’s way.']
  };
  // density: margin top and side in inches (the same for all three, as in the book), line height, space between couplets
  var DENSITY = { tight: [.8, .7, 1.45, .35], standard: [.8, .7, 1.55, .55], wide: [.8, .7, 1.65, .7] };

  function size() { return (typeset.pageSize || '5.5x8.5').split('x').map(Number); }

  function page() {
    document.documentElement.style.setProperty('--ratio', size()[0] / size()[1]);
    all('#sherStepper .stepper-btn').forEach(function (b, i) { b.disabled = i ? typeset.sher >= 10 : typeset.sher <= 4; });
    var pg = $('samplePage'), room = pg.parentNode.clientHeight;
    if (!room) return;
    var w = size()[0], h = size()[1], d = DENSITY[typeset.density] || DENSITY.standard, px = (room - 26) / 9;
    var prose = ['Fiction', 'Non-fiction'].indexOf(get('rp_type')) >= 0;
    var lang = { Hindi: 'hi', Urdu: 'ur' }[get('rp_language')] || 'en';
    var font = lang === 'hi' ? "'" + typeset.font + "', serif" : lang === 'ur' ? "'Noto Nastaliq Urdu', serif" : 'Newsreader, Georgia, serif';
    var mid = lang === 'ur' ? d[2] + .65 : d[2], tall = (h - 2 * d[0] - .12) * px, body, fs;
    if (prose) {
      fs = px * (lang === 'en' ? .195 : .185);
      var line = fs * mid;
      tall = Math.floor(tall / line) * line;      // whole lines only
      body = '<div class="prose">' + PROSE[lang].map(function (p) { return '<p>' + p + '</p>'; }).join('') + '</div>';
    } else {
      var n = typeset.sher;
      fs = Math.min(px * .235, tall / (n * (2 * mid + d[3]) + (lang === 'ur' ? 5.2 : 3.9)));
      if (lang === 'en') fs = Math.min(fs, (w - 1.7 * d[1]) * px / 18.5);
      body = '<h3>' + POEMS[lang][1][0][0].replace(/,$/, '') + '</h3><h4>' + POEMS[lang][0] + '</h4><div class="v" style="gap:' + d[3] + 'em">'
        + POEMS[lang][1].slice(0, n).map(function (s) { return '<div>' + s[0] + '<br>' + s[1] + '</div>'; }).join('') + '</div>';
    }
    var deva = lang === 'hi' && typeset.digits === 'devanagari';
    var v = { '--pw': w, '--ph': h, '--mt': d[0] * px + 'px', '--mx': d[1] * px * .85 + 'px' };
    Object.keys(v).forEach(function (k) { pg.style.setProperty(k, v[k]); });
    pg.innerHTML = '<span class="dim x">' + w + ' in</span><span class="dim y">' + h + ' in</span>'
      + '<div class="t" lang="' + lang + '" dir="' + (lang === 'ur' ? 'rtl' : 'ltr') + '" style="height:' + tall + 'px;font:400 ' + fs + 'px/' + mid + ' ' + font.replace(/"/g, '') + '">' + body + '</div>'
      + '<div class="n"' + (deva ? ' lang="hi" style="font-family:' + font + '"' : '') + '>' + (deva ? '४१' : '41') + '</div>';
  }

  // ── the author's cover, wherever a [data-cover] is on the screen ───────
  var printed = null;    // the engine's own drawing of it, once step 7 has asked
  var paper = '';        // its background colour, which is not exactly the one of the swatch
  function covers() {
    if (pubDetails.title) $('rpBookTitle').textContent = pubDetails.title;
    var c = coverColours[coverState.colour] || coverColours.night;
    var img = coverState.stockPhotoThumb || coverState.imgDataUrl || '';
    var hindi = /[ऀ-ॿ]/.test(pubDetails.title || get('rp_title'));
    all('[data-cover], #coverFront, [data-thumb]').forEach(function (el) { el.lang = hindi ? 'hi' : ''; });
    all('.cut').forEach(function (el) { el.style.setProperty('--cb', printed && paper || c.bg); });
    all('[data-cover]').forEach(function (el) {
      var w = el.offsetWidth;
      if (!w) return;
      el.style.backgroundColor = c.bg;
      if (printed && el.closest('#panel-7')) el.innerHTML = '<img src="' + printed + '" alt="">';
      else el.innerHTML = buildCoverArt(coverState.layout, img, w / 195);
    });
  }

  function step(n) {
    page();
    printed = null;
    covers();
    if (n === 7 && window.RWReview) RWReview.cover().then(function (url) {
      if (!url || currentStep !== 7) return;
      printed = url; paper = ''; covers();
      var im = new Image();
      im.onload = function () {
        var cv = document.createElement('canvas'), g = cv.getContext('2d');
        cv.width = cv.height = 1;
        g.drawImage(im, im.naturalWidth * .96, im.naturalHeight * .985, 1, 1, 0, 0, 1, 1);
        paper = 'rgb(' + Array.prototype.slice.call(g.getImageData(0, 0, 1, 1).data, 0, 3) + ')';
        if (printed === url) covers();
      };
      im.src = url;
    });
  }

  // ── what is chosen, for screen readers: it follows the classes the rest of the page sets ──
  function tell(el) {
    if (el.classList.contains('toggle-switch')) el.setAttribute('aria-checked', String(el.classList.contains('on')));
    else if (el.tagName === 'BUTTON' && el.matches('.sel-card, .font-row, .cover-layout-card, .cover-colour-swatch, .cover-img-option'))
      el.setAttribute('aria-pressed', String(el.classList.contains('selected')));
  }
  var panel = document.querySelector('.main-panel');
  all('button', panel).forEach(tell);
  new MutationObserver(function (list) { list.forEach(function (m) { tell(m.target); }); })
    .observe(panel, { subtree: true, attributes: true, attributeFilter: ['class'] });

  var zone = $('uploadZone');
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(function (ev) {
    zone.addEventListener(ev, function () { zone.classList.toggle('over', ev === 'dragenter' || ev === 'dragover'); });
  });

  if (window.ResizeObserver) {
    new ResizeObserver(page).observe($('samplePage').parentNode);
    var was = 0;
    new ResizeObserver(function () { var w = $('coverFront').offsetWidth; if (w && w !== was) { was = w; updateCoverPreview(); } }).observe($('coverFront'));
  }

  window.RWLook = { page: page, covers: covers, step: step };
  page();
})();
