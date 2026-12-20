/**
 * प्रलंबित प्रकरण व्यवस्थापन प्रणाली (बेला • बोरी • एमआयडीसी) • व्हर्जन 6
 * हा कोड SDPO कार्यालयाच्या Google Sheet ला जोडलेला (Extensions → Apps Script) आहे.
 * ॲप दोन प्रकारे उघडते: (1) Apps Script ची /exec लिंक, (2) स्वतःचे ॲप (GitHub Pages) जे याच कोडशी API ने बोलते.
 * भूमिका: SDPO = मुख्य प्रशासक (सर्व अधिकार) • SDPOV = SDPO अधिकारी (सर्व पाहणे) •
 *         PS = पो.स्टे. क्राईम रायटर (स्वतःचे पो.स्टे.) • PSV = पो.स्टे. अधिकारी (स्वतःचे पो.स्टे. फक्त पाहणे)
 */
var VERSION = '10.30.0';
/** स्वतःचे ॲप (GitHub Pages). जुनी Apps Script लिंक उघडली तर इथे पाठवले जाते. LINKS शीटमधील B5 ने बदलता येते. */
var WEB_DEF = '';
var PS_LIST = ['BELA', 'BORI', 'MIDC'];
var PS_MR = { BELA: 'बेला', BORI: 'बोरी', MIDC: 'एमआयडीसी' };
var TYPES = ['IPC-BNS', 'SLL', 'दारूबंदी', 'AD'];
var COLS = ['id', 'ps', 'type', 'year', 'crno', 'kalam', 'date', 'place', 'io', 'acc', 'head', 'reason', 'status',
  'csDate', 'ccNo', 'ccDate', 'closeDate', 'closeType', 'remark', 'oldRemark', 'created', 'updated', 'updatedBy',
  'deleted', 'delReason', 'ipc', 'bns', 'closeCode', 'closeNo', 'accCount', 'bhag', 'sub', 'doc',
  'by', 'src', 'orig', 'adLink', 'delReq', 'nikal', 'nd'];
/** v6: by = नोंद करणारा, src = नोंदीची पद्धत, orig = extra FIR चा मूळ गुन्हा (id), adLink = मर्ग ↔ गुन्हा, delReq = हटवण्याची विनंती (JSON) */
var SRC = ['manual', 'fir', 'firimg', 'excel', 'voice', 'paste', 'copy', 'grid', 'ad', 'recon', 'old', 'missed'];
var DEL_KINDS = ['दुहेरी नोंद', 'चुकीची नोंद'];
var AD_CONV = 'गुन्ह्यात रूपांतर';
/** Head वरून सुचवायची IPC / BNS कलमे (सेटिंग्जमधून बदलता येतात) */
var HSEC_DEF = { 'THEFT': ['379', '303'], 'HBT': ['454', '331'], 'HURT': ['324', '118'], 'GRIEVOUS HURT': ['326', '117'], 'CHEATING': ['420', '318'], 'CBT': ['406', '316'],
  'MOLESTATION': ['354', '74'], 'RAPE': ['376', '64'], 'KIDNAPPING': ['363', '137'], 'ACCIDENT': ['304(अ)', '106'], 'SIMPLE ACCIDENT': ['337', '125(अ)'], 'GRIEVOUS ACCIDENT': ['338', '125(ब)'],
  'RASH AND NEGLIGENCE': ['279', '281'], 'DANGER OBSTRUCTION': ['283', '285'], 'MURDER': ['302', '103'], 'ATTEMPT TO MURDER': ['307', '109'], 'ROBBERY': ['392', '309'], 'DACOITY': ['395', '310'],
  'RIOT': ['147', '191'], 'MISCHIEF': ['427', '324'], 'TRESPASS': ['447', '329'], 'CRUELTY TO MARRIED WOMAN': ['498(अ)', '85'], 'OBSCENE ACT': ['294', '296'], 'DISOBEDIENCE': ['188', '223'],
  'ASSAULT ON PUBLIC SERVANT': ['353', '132'], 'ENMITY BETWEEN GROUPS': ['153(अ)', '196'], 'CULPABLE HOMICIDE': ['304', '105'], 'DOWRY DEATH': ['304(ब)', '80'], 'ABETMENT OF SUICIDE': ['306', '108'] };
var LOG_COLS = ['time', 'who', 'ps', 'id', 'action', 'label', 'detail'];
var CC_REASON = 'सी.सी. क्र. मिळणे बाकी';
var OPEN_REASON = 'तपास सुरू';
/** निपटारा फॉर्मचे कोड (Nikal_Template प्रमाणे) */
var CODES = { CC: 'कोर्ट केस (CC)', AF: 'अ फायनल', BF: 'ब फायनल', CF: 'क फायनल', TR: 'वर्ग', NC: 'नॉन-कॉग्निझेबल',
  W: 'मागे घेतला', Q: 'रद्द (Quash)', AB: 'Abated', CNI: 'CNI' };
var CODE_ORDER = ['CC', 'AF', 'BF', 'CF', 'TR', 'NC', 'W', 'Q', 'AB', 'CNI'];
var CLOSE_AD = ['मर्ग समरी', 'गुन्ह्यात रूपांतर'];
/** प्रलंबित कारणांची मूळ यादी. SDPO कार्यालय ॲपमधील ⚙️ सेटिंग्जमधून यात भर घालू / काढू शकते. */
var DEFAULT_REASONS = ['दोषारोपपत्र तयार करणे बाकी', 'साक्षीदारांचे बयान नोंदवणे बाकी', 'आरोपी शोध घेणे बाकी',
  'अज्ञात आरोपीचा शोध घेणे बाकी', 'आरोपी अटक करणे बाकी', 'उर्वरीत आरोपी अटक करणे बाकी', 'सिए रीपोर्ट अप्राप्त',
  'पीएम रिपोर्ट अप्राप्त', 'क्वेरी करणे बाकी', 'आर टी ओ निरीक्षण करणे', 'आर टी ओ निरीक्षण अहवाल प्राप्त करणे बाकी',
  'स्क्रुटनीसाठी रवाना', 'अ/ब/क फायनल बाकी', 'निर्गतीबाबत अहवाल बाकी', 'पीडित / हरवलेल्याचा शोध सुरू',
  'हायकोर्ट स्टे', 'तपास सुरू'];
/** मर्ग: मृत्यूच्या कारणांची मूळ यादी. SDPO सेटिंग्जमधून बदलू शकतात. */
var DEFAULT_ADC = ['पाण्यात बुडून', 'गळफास', 'विषप्राशन', 'रस्ता अपघात', 'रेल्वे अपघात', 'आजारपण / नैसर्गिक', 'हृदयविकार',
  'विजेचा धक्का', 'जळून', 'उंचावरून पडून', 'सर्पदंश', 'अज्ञात कारण'];
/** उप-शीर्ष (फक्त ॲपमधील माहितीसाठी; SP यादी / RDP वर परिणाम नाही). "इतर" निवडल्यास स्वतः लिहिता येते. */
var SUBS_DEF = {
  'THEFT': ['दुचाकी', 'चारचाकी', 'रेती (Sand)', 'मोबाईल', 'चेन स्नॅचिंग', 'जनावरे', 'इतर'],
  'HBT': ['दिवसा', 'रात्री'], 'RAPE': ['अल्पवयीन', 'सज्ञान'], 'MOLESTATION': ['अल्पवयीन', 'सज्ञान'], 'KIDNAPPING': ['अल्पवयीन', 'सज्ञान'],
  'ACCIDENT': ['प्राणांतिक', 'गंभीर जखमी', 'किरकोळ'], 'CHEATING': ['ऑनलाइन (सायबर)', 'इतर'], 'ROBBERY': ['रस्त्यावर', 'चेन', 'इतर']
};
/** नेहमीची कलमे (फॉर्ममध्ये यादीतून निवडता येतात, स्वतः लिहिणेही चालू) */
var KALAMS_REQ = [
  '103(1) बीएनएस',
  '105 बीएनएस',
  '106(1) बीएनएस',
  '109(1) बीएनएस',
  '110 बीएनएस',
  '115(2) बीएनएस',
  '117(2) बीएनएस',
  '118(1) बीएनएस',
  '118(2) बीएनएस',
  '121(1) बीएनएस',
  '125(अ) बीएनएस',
  '125(ब) बीएनएस',
  '126(2) बीएनएस',
  '127(2) बीएनएस',
  '132 बीएनएस',
  '137(2) बीएनएस',
  '140(3) बीएनएस',
  '61(2) बीएनएस',
  '64(1) बीएनएस',
  '65(1) बीएनएस',
  '66 बीएनएस',
  '70(1) बीएनएस',
  '74 बीएनएस',
  '75 बीएनएस',
  '76 बीएनएस',
  '77 बीएनएस',
  '78 बीएनएस',
  '79 बीएनएस',
  '80(2) बीएनएस',
  '85 बीएनएस',
  '86 बीएनएस',
  '87 बीएनएस',
  '189(2) बीएनएस',
  '191(2) बीएनएस',
  '191(3) बीएनएस',
  '194(2) बीएनएस',
  '196(1) बीएनएस',
  '223 बीएनएस',
  '281 बीएनएस',
  '285 बीएनएस',
  '292 बीएनएस',
  '296 बीएनएस',
  '303(2) बीएनएस',
  '304(2) बीएनएस',
  '305 बीएनएस',
  '306 बीएनएस',
  '309(4) बीएनएस',
  '310(2) बीएनएस',
  '311 बीएनएस',
  '316(2) बीएनएस',
  '317(2) बीएनएस',
  '318(4) बीएनएस',
  '319(2) बीएनएस',
  '324(4) बीएनएस',
  '326 बीएनएस',
  '329(3) बीएनएस',
  '331(3) बीएनएस',
  '331(4) बीएनएस',
  '333 बीएनएस',
  '351(2) बीएनएस',
  '351(3) बीएनएस',
  '352 बीएनएस',
  '356(2) बीएनएस',
  '3(5) बीएनएस',
  '302 भादवि',
  '304 भादवि',
  '304(अ) भादवि',
  '307 भादवि',
  '323 भादवि',
  '324 भादवि',
  '325 भादवि',
  '326 भादवि',
  '341 भादवि',
  '354 भादवि',
  '354(अ) भादवि',
  '354(ड) भादवि',
  '363 भादवि',
  '366 भादवि',
  '376 भादवि',
  '379 भादवि',
  '380 भादवि',
  '392 भादवि',
  '394 भादवि',
  '395 भादवि',
  '397 भादवि',
  '406 भादवि',
  '411 भादवि',
  '420 भादवि',
  '427 भादवि',
  '447 भादवि',
  '452 भादवि',
  '454 भादवि',
  '457 भादवि',
  '498(अ) भादवि',
  '504 भादवि',
  '506 भादवि',
  '509 भादवि',
  '143 भादवि',
  '147 भादवि',
  '148 भादवि',
  '149 भादवि',
  '188 भादवि',
  '279 भादवि',
  '337 भादवि',
  '338 भादवि',
  '34 भादवि',
  '109 भादवि',
  '120(ब) भादवि',
  '65(अ) महा. दारूबंदी कायदा',
  '65(ब) महा. दारूबंदी कायदा',
  '65(क) महा. दारूबंदी कायदा',
  '65(ड) महा. दारूबंदी कायदा',
  '65(ई) महा. दारूबंदी कायदा',
  '65(फ) महा. दारूबंदी कायदा',
  '66(1)(ब) महा. दारूबंदी कायदा',
  '68 महा. दारूबंदी कायदा',
  '83 महा. दारूबंदी कायदा',
  '85(1) महा. दारूबंदी कायदा',
  '12(अ) महा. जुगार प्रतिबंध कायदा',
  '12(ब) महा. जुगार प्रतिबंध कायदा',
  '122 महा. पोलीस कायदा',
  '135 महा. पोलीस कायदा',
  '37(1)(3) महा. पोलीस कायदा',
  '37(1)(3), 135 महा. पोलीस कायदा',
  '33(1) महा. पोलीस कायदा',
  '184 मोवाका',
  '185 मोवाका',
  '134 मोवाका',
  '187 मोवाका',
  '3, 181 मोवाका',
  '3(1), 181 मोवाका',
  '112, 183 मोवाका',
  '119, 177 मोवाका',
  '5, 180 मोवाका',
  '3, 25 शस्त्र कायदा',
  '4, 25 शस्त्र कायदा',
  '5, 25 शस्त्र कायदा',
  '7, 25 शस्त्र कायदा',
  '3, 27 शस्त्र कायदा',
  '8(क), 20 NDPS कायदा',
  '8(क), 21 NDPS कायदा',
  '8(क), 22 NDPS कायदा',
  '8(क), 27 NDPS कायदा',
  '135 विद्युत कायदा',
  '126 विद्युत कायदा',
  '4 POCSO कायदा',
  '6 POCSO कायदा',
  '8 POCSO कायदा',
  '10 POCSO कायदा',
  '12 POCSO कायदा',
  '3(1)(r) Atrocities कायदा',
  '3(1)(s) Atrocities कायदा',
  '3(2)(va) Atrocities कायदा',
  '194 BNSS (मर्ग)',
  '103(2) बीएनएस',
  '64(2) बीएनएस',
  '96 बीएनएस',
  '125 बीएनएस',
  '139(1) बीएनएस',
  '140(1) बीएनएस',
  '140(2) बीएनएस',
  '308(2) बीएनएस',
  '142 महा. पोलीस कायदा',
  '27 NDPS कायदा',
  '14 POCSO कायदा',
  '15 POCSO कायदा',
  '17 POCSO कायदा',
  '354(ब) भादवि',
  '354(क) भादवि'
];
var KALAMS_DEF = ['303(2) बीएनएस', '305 बीएनएस', '331(4) बीएनएस', '318(4) बीएनएस', '115(2) बीएनएस', '118(1) बीएनएस', '74 बीएनएस', '296 बीएनएस',
  '351(2) बीएनएस', '352 बीएनएस', '3(5) बीएनएस', '281 बीएनएस', '125(अ) बीएनएस', '125(ब) बीएनएस', '106(1) बीएनएस', '324(4) बीएनएस', '285 बीएनएस',
  '65(ई) महा. दारूबंदी कायदा', '65(फ) महा. दारूबंदी कायदा', '12(अ) महा. जुगार प्रतिबंध कायदा', '185 मोवाका', '3, 181 मोवाका', '3(1), 181 मोवाका',
  '135 विद्युत कायदा', '4, 25 शस्त्र कायदा', '8(क), 20(ब) NDPS कायदा', '194 BNSS (मर्ग)'];
/** पत्रांचे फॉरमॅट. { } मधील जागा ॲप आपोआप भरते. */
var LETTER_DEF = {
  rem: { title: 'स्मरणपत्र', head: 'उपविभागीय पोलीस अधिकारी कार्यालय\nउपविभाग नागपूर (ग्रामीण)', ref: 'जा.क्र. /       / {वर्ष}', to: 'प्रति,\n{IO}\nपोलीस ठाणे {पो.स्टे.}',
    subject: 'विषय: {कालावधी} पासून प्रलंबित गुन्ह्यांचा तपास पूर्ण करणेबाबत.',
    body: 'आपणाकडे तपासावर असलेले खालील गुन्हे {कालावधी} पासून प्रलंबित आहेत. सदर गुन्ह्यांचा तपास तात्काळ पूर्ण करून दोषारोपपत्र / अंतिम अहवाल सादर करावा व केलेल्या कार्यवाहीचा अहवाल या कार्यालयास सादर करावा.\n\n{गुन्ह्यांची यादी}',
    signName: '', signPost: 'उपविभागीय पोलीस अधिकारी', signPlace: 'नागपूर', sign: '', cc: 'प्रत:\nपोलीस निरीक्षक, पोलीस ठाणे {पो.स्टे.} यांना माहितीस्तव व आवश्यक कार्यवाहीस्तव.' },
  praise: { title: 'प्रशंसापत्र', head: 'उपविभागीय पोलीस अधिकारी कार्यालय\nउपविभाग नागपूर (ग्रामीण)', ref: 'जा.क्र. /       / {वर्ष}', to: 'प्रति,\n{नाव}\nपोलीस ठाणे {पो.स्टे.}',
    subject: 'विषय: {महिना} महिन्यातील उत्कृष्ट कामगिरीबाबत प्रशंसापत्र.',
    body: '{महिना} महिन्यात पोलीस ठाणे {पो.स्टे.} यांनी प्रलंबित गुन्ह्यांच्या निपटाऱ्यामध्ये उत्कृष्ट कामगिरी केली आहे. या महिन्यात {निपटारा} गुन्ह्यांचा निपटारा, {दोषारोपपत्र} दोषारोपपत्रे दाखल करण्यात आली असून उपविभागात {क्रमांक} क्रमांक प्राप्त केला आहे.\n\nआपल्या या कामगिरीबद्दल आपले अभिनंदन करण्यात येते व पुढील कामकाजासाठी शुभेच्छा.',
    signName: '', signPost: 'उपविभागीय पोलीस अधिकारी', signPlace: 'नागपूर', sign: '', cc: '' }
};
/** मासिक रँकिंगचे गुण: प्रत्येक निपटारा / दोषारोपपत्र / 1 वर्षावरील निपटारा यासाठी */
var RANKW_DEF = { disp: 2, cs: 1, old: 3, newCase: 0 };
var TZ = 'Asia/Kolkata';
var LOGIN_ERR = 'LOGIN: कृपया पुन्हा लॉगिन करा';
/** भूमिका: all = सर्व पो.स्टे. दिसतात, w = बदल करू शकतो, admin = सेटिंग्ज / यूजर */
var ROLE = {
  SDPO: { l: 'SDPO कार्यालय (मुख्य प्रशासक)', all: 1, w: 1, admin: 1 },
  SDPOV: { l: 'SDPO (अधिकारी: सर्व पाहणे)', all: 1, w: 0, admin: 0 },
  PS: { l: 'पो.स्टे. क्राईम रायटर', all: 0, w: 1, admin: 0 },
  PSV: { l: 'पो.स्टे. अधिकारी (फक्त पाहणे)', all: 0, w: 0, admin: 0 }
};
/** जुनी (RDP) पद्धत: गट */
var BHAG_OV = ['15', '6', 'O6', 'J', 'D']; // हाताने ठरवता येणारे जुने गट (मर्ग फक्त AD प्रकारातून)
var OLD_G = { '15': 'भादवि भाग 1 ते 5', '6': 'भादवि भाग 6', 'O6': 'इतर भाग 6', 'J': 'जुगार', 'D': 'दारूबंदी', 'M': 'मर्ग' };
/** भाग 1-5 / भाग 6 कलम नियम (PL_BORI_4-26 वरून). सेटिंग्जमधून बदलता येतात. */
var BHAG_DEF = { bA: '281, 285, 296, 223, 289, 291, 324', bO: '125, 115, 351, 352, 3', iA: '279, 283, 294, 188, 289, 290, 427', iO: '336, 323, 504, 506, 34' };
/** Head यादी v2 (13-10-2026): h = नाव, t = प्रकार, g = जुना गट (15 / 6 / K = कलमावरून / O6 / J / D), a = जुनी नावे */
var HEADS_DEF = [{"h":"DANGER OBSTRUCTION","t":"IPC-BNS","g":"6","a":["DENGER OBSTUCTION"]},{"h":"THEFT","t":"IPC-BNS","g":"15","a":[]},{"h":"HURT","t":"IPC-BNS","g":"K","a":[]},{"h":"RASH AND NEGLIGENCE","t":"IPC-BNS","g":"15","a":["RUSH AND NIGLIGENCY"]},{"h":"ACCIDENT","t":"IPC-BNS","g":"6","a":[]},{"h":"GRIEVOUS ACCIDENT","t":"IPC-BNS","g":"15","a":["GRAVIOUS ACCIDENT"]},{"h":"HBT","t":"IPC-BNS","g":"15","a":[]},{"h":"CHEATING","t":"IPC-BNS","g":"15","a":[]},{"h":"SIMPLE ACCIDENT","t":"IPC-BNS","g":"15","a":[]},{"h":"KIDNAPPING","t":"IPC-BNS","g":"15","a":["KIDNAPING"]},{"h":"OBSCENE ACT","t":"IPC-BNS","g":"6","a":["OBSCENCE ACT"]},{"h":"MOLESTATION","t":"IPC-BNS","g":"15","a":["MOLISTATION"]},{"h":"CBT","t":"IPC-BNS","g":"15","a":[]},{"h":"MISCHIEF","t":"IPC-BNS","g":"K","a":["MISHCHIF"]},{"h":"RAPE","t":"IPC-BNS","g":"15","a":[]},{"h":"RIOT","t":"IPC-BNS","g":"15","a":["ROIT"]},{"h":"TRESPASS","t":"IPC-BNS","g":"15","a":[]},{"h":"ATTEMPT TO MURDER","t":"IPC-BNS","g":"15","a":[]},{"h":"CRUELTY TO MARRIED WOMAN","t":"IPC-BNS","g":"15","a":["MARRIED WOMAN TO CRUELTY"]},{"h":"DISOBEDIENCE","t":"IPC-BNS","g":"6","a":[]},{"h":"ASSAULT ON PUBLIC SERVANT","t":"IPC-BNS","g":"15","a":["ASSAULT ON GOV.SER."]},{"h":"MURDER","t":"IPC-BNS","g":"15","a":[]},{"h":"ENMITY BETWEEN GROUPS","t":"IPC-BNS","g":"15","a":["ENIMITY BETWEEN GROUP"]},{"h":"ROBBERY","t":"IPC-BNS","g":"15","a":["ROBBARY","ROBERRY"]},{"h":"PETTY ORGANISED CRIME","t":"IPC-BNS","g":"15","a":["PETTY ORGANIED CRIME"]},{"h":"CULPABLE HOMICIDE","t":"IPC-BNS","g":"15","a":[]},{"h":"ABETMENT OF SUICIDE","t":"IPC-BNS","g":"15","a":["ABETMENT OF SUSIEDE"]},{"h":"SNATCHING","t":"IPC-BNS","g":"15","a":["SNACHING"]},{"h":"EVE TEASING","t":"IPC-BNS","g":"15","a":["EYE TASING"]},{"h":"PUBLIC NUISANCE","t":"IPC-BNS","g":"6","a":["291"]},{"h":"OTHER IPC / BNS","t":"IPC-BNS","g":"K","a":["OTHER","OTHER IPC / BNS CRIMES NOT INCLUDED ABOVE"]},{"h":"EXTORTION","t":"IPC-BNS","g":"15","a":[]},{"h":"WRONGFUL RESTRAINT","t":"IPC-BNS","g":"15","a":["WORNGFUL RESTRAINT"]},{"h":"HUMAN TRAFFICKING","t":"IPC-BNS","g":"15","a":[]},{"h":"INSULT TO RELIGION","t":"IPC-BNS","g":"15","a":["INSULT THE RELIGION"]},{"h":"FALSE INFORMATION","t":"IPC-BNS","g":"15","a":[]},{"h":"AFFRAY","t":"IPC-BNS","g":"15","a":[]},{"h":"DACOITY","t":"IPC-BNS","g":"15","a":[]},{"h":"ANIMAL BITE","t":"IPC-BNS","g":"6","a":[]},{"h":"UNLAWFUL LABOUR","t":"IPC-BNS","g":"15","a":["UNLAWFUL LABOR"]},{"h":"MV ACT","t":"SLL","g":"O6","a":[]},{"h":"ELECTRICITY ACT","t":"SLL","g":"O6","a":["ELECTRICITY"]},{"h":"GAMBLING","t":"SLL","g":"J","a":[]},{"h":"NDPS ACT","t":"SLL","g":"O6","a":["NDPS"]},{"h":"BP ACT","t":"SLL","g":"O6","a":["122","MPA"]},{"h":"CRUELTY TO ANIMALS","t":"SLL","g":"O6","a":["CRUALITY OF ANIMAL"]},{"h":"ACB","t":"SLL","g":"O6","a":[]},{"h":"EC ACT","t":"SLL","g":"O6","a":[]},{"h":"ENVIRONMENT ACT","t":"SLL","g":"O6","a":["ENORMENT ACT"]},{"h":"ARMS ACT","t":"SLL","g":"O6","a":["ARM ACT"]},{"h":"PROPERTY DAMAGE","t":"SLL","g":"O6","a":[]},{"h":"IT ACT","t":"SLL","g":"O6","a":[]},{"h":"RAGGING ACT","t":"SLL","g":"O6","a":["RAGGING"]},{"h":"COPYRIGHT ACT","t":"SLL","g":"O6","a":[]},{"h":"MONEY LENDING ACT","t":"SLL","g":"O6","a":["MONEY LONDRING"]},{"h":"REPRESENTATION OF PEOPLE ACT","t":"SLL","g":"O6","a":["LOKPRATINIDHI KAYDA"]},{"h":"VILLAGE PANCHAYAT ACT","t":"SLL","g":"O6","a":["MAHARASHTRA VILLAGE PANCHAYATS ACT, 1958"]},{"h":"MEDICAL ACT","t":"SLL","g":"O6","a":[]},{"h":"SENIOR CITIZENS ACT","t":"SLL","g":"O6","a":["SENIOR CITIZENNS ACT"]},{"h":"COTPA ACT","t":"SLL","g":"O6","a":["COPTA ACT"]},{"h":"TREE FELLING ACT","t":"SLL","g":"O6","a":["PUBLIC PROPERTY ACT"]},{"h":"SOCIAL BOYCOTT ACT","t":"SLL","g":"O6","a":["OTHER 6"]},{"h":"PITA ACT","t":"SLL","g":"O6","a":[]},{"h":"FOOD SAFETY ACT","t":"SLL","g":"O6","a":["NATIONAL FOOD SECURITY ACT"]},{"h":"ANIMAL PRESERVATION ACT","t":"SLL","g":"O6","a":["MAHARASHTRA ANIMAL PRESERVATION ACT"]},{"h":"DOWRY PROHIBITION ACT","t":"SLL","g":"O6","a":["DOWRY PROHIBITION AC"]},{"h":"PROHIBITION","t":"दारूबंदी","g":"D","a":[]}];
var BRAND_DEF = {
  title: 'उपविभागीय कार्यालय', city: 'नागपूर', app: 'MCR', appEn: 'Monthly Crime Review',
  office: 'उपविभागीय पोलीस अधिकारी कार्यालय', sign: 'उपविभागीय पोलीस अधिकारी', ps: PS_MR, logo: ''
};

/* ---------- वेब ॲप ---------- */
/* v10.8: /exec लिंकवर जुने (अंगभूत) ॲप दाखवले जात नाही; नेहमी नवीन सुरक्षित ॲपकडे पाठवले जाते */
/* v10.30: repo चे नाव MCR-app झाले, म्हणून ॲपची नवीन लिंक */
var APP_HOME = 'https://crimesdponagpur.github.io/MCR-app/';
function doGet(e) {
  if (e && e.parameter && e.parameter.api === 'brand') return json_({ ok: true, d: brand() });
  var u = JSON.stringify(APP_HOME).replace(/</g, '\\u003c');
  return HtmlService.createHtmlOutput('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:sans-serif;background:#0a1a3f;color:#fff;text-align:center;padding:40px 16px">' +
    '<h2 style="font-weight:600">MCR ॲप नवीन लिंकवर आहे</h2><p>खालील बटण दाबा आणि पुढे तीच लिंक वापरा.</p>' +
    '<p><a id="go" target="_top" style="display:inline-block;background:#d4a537;color:#0a1a3f;padding:14px 22px;border-radius:12px;font-weight:700;text-decoration:none">MCR ॲप उघडा</a></p>' +
    '<script>var u=' + u + ';document.getElementById("go").href=u;try{window.top.location.href=u}catch(e){}</script>')
    .setTitle('MCR').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
/** स्वतःच्या ॲपसाठी API: { fn, args } → { ok, d } किंवा { ok:false, e } */
function doPost(e) {
  var API = { brand: brand, login: login, getData: getData, act: act, ntGet: ntGet, ntAct: ntAct, ntFile: ntFile, nfGet: nfGet, nfAct: nfAct, nfFile: nfFile };
  try {
    var b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!API.hasOwnProperty(b.fn)) throw new Error('चुकीची विनंती');
    var out = JSON.stringify({ ok: true, d: API[b.fn].apply(null, b.args || []) });
    if (out.length > 200000) return ContentService.createTextOutput(JSON.stringify({ ok: true, z: 1, d: Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(out, 'application/json')).getBytes()) })).setMimeType(ContentService.MimeType.JSON);
    return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return json_({ ok: false, e: (err && err.message) || String(err) });
  }
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- Sheet ---------- */
function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('हा कोड चुकीच्या प्रोजेक्टमध्ये आहे. "Pending App 2026" Google Sheet उघडा → Extensions → Apps Script, आणि तिथेच हा कोड टाका.');
  return ss;
}
function sheet_(name, cols) {
  var ss = ss_(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function casesSheet_() {
  var sh = sheet_('CASES', COLS);
  if (sh.getLastColumn() < COLS.length) sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold');
  return sh;
}
function logSheet_() { return sheet_('LOG', LOG_COLS); }

function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
/* शीटचा वेळ-क्षेत्र (उदा. America/Los_Angeles) व स्क्रिप्टचा (IST) वेगळा असल्यास, शीटने तारीख म्हणून साठवलेला मजकूर
   त्याच क्षेत्रात परत वाचणे; नाहीतर प्रत्येक जतनाला created वेळ 12½ तासांनी पुढे सरकते */
var SSTZ = '';
function sstz_() { if (!SSTZ) { try { SSTZ = ss_().getSpreadsheetTimeZone() || TZ; } catch (e) { SSTZ = TZ; } } return SSTZ; }
function cell_(v, c) {
  if (v instanceof Date) return Utilities.formatDate(v, sstz_(), (c === 'created' || c === 'updated') ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd');
  return v === null || v === undefined ? '' : v;
}
function readAll_() {
  var sh = casesSheet_(), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, COLS.length).getValues().map(function (r) {
    return r.map(function (v, i) { return cell_(v, COLS[i]); });
  });
}
function readLog_() {
  var lsh = logSheet_(), n = lsh.getLastRow();
  if (n < 2) return [];
  var from = Math.max(2, n - 3000);
  return lsh.getRange(from, 1, n - from + 1, LOG_COLS.length).getValues().map(function (r) {
    return r.map(function (v, i) { return cell_(v, i === 0 ? 'updated' : ''); });
  });
}
function toObj_(r) { var o = {}; COLS.forEach(function (c, i) { o[c] = r[i]; }); return o; }
function toRow_(o) { return COLS.map(function (c) { return o[c] === undefined || o[c] === null ? '' : o[c]; }); }

/* ---------- जलद वाचनासाठी cache ---------- */
var CK = 'v5_';
function cGet_(name) {
  try {
    var c = CacheService.getScriptCache(), head = c.get(CK + name);
    if (!head) return null;
    var h = head.split('|'), keys = [];
    for (var i = 0; i < Number(h[0]); i++) keys.push(CK + name + '_' + h[1] + '_' + i);
    var m = c.getAll(keys), s = '';
    for (var j = 0; j < keys.length; j++) { if (m[keys[j]] == null) return null; s += m[keys[j]]; }
    return JSON.parse(s);
  } catch (e) { return null; }
}
function cPut_(name, val) {
  try {
    var c = CacheService.getScriptCache(), s = JSON.stringify(val), stamp = newKey_().slice(0, 8), o = {}, n = 0;
    for (var i = 0; i < s.length; i += 25000) o[CK + name + '_' + stamp + '_' + (n++)] = s.slice(i, i + 25000);
    c.putAll(o, 3600);
    c.put(CK + name, n + '|' + stamp, 3600);
  } catch (e) { cDel_(name); }
}
function cDel_(name) { try { CacheService.getScriptCache().remove(CK + name); } catch (e) {} }
function rows_(fresh) {
  var r = fresh ? null : cGet_('rows');
  if (!r) { r = readAll_(); cPut_('rows', r); }
  return r;
}
function logs_(fresh) {
  var r = fresh ? null : cGet_('log');
  if (!r) { r = readLog_(); cPut_('log', r); }
  return r;
}

/* ---------- सेटिंग्ज (SETTINGS शीट: की | मूल्य; मोठे मूल्य अनेक कॉलममध्ये) ---------- */
var SET_MEMO = null;
function setAll_() {
  if (SET_MEMO) return SET_MEMO;
  var m = cGet_('settings');
  if (!m) {
    m = {};
    var sh = ss_().getSheetByName('SETTINGS');
    if (sh && sh.getLastRow() >= 1) {
      var w = Math.max(2, sh.getLastColumn());
      sh.getRange(1, 1, sh.getLastRow(), w).getValues().forEach(function (r) {
        if (!r[0]) return;
        var s = ''; for (var i = 1; i < r.length; i++) s += String(r[i] == null ? '' : r[i]);
        try { m[r[0]] = JSON.parse(s); } catch (e) {}
      });
    }
    cPut_('settings', m);
  }
  SET_MEMO = m; return m;
}
function getSet_(k, def) { var m = setAll_(); return m.hasOwnProperty(k) ? m[k] : def; }
function putSet_(k, v) {
  var ss = ss_(), sh = ss.getSheetByName('SETTINGS');
  if (!sh) { sh = ss.insertSheet('SETTINGS'); }
  var s = JSON.stringify(v), parts = [];
  for (var i = 0; i < s.length; i += 45000) parts.push(s.slice(i, i + 45000));
  if (!parts.length) parts.push('');
  var n = sh.getLastRow(), row = -1;
  if (n >= 1) { var keys = sh.getRange(1, 1, n, 1).getValues(); for (var j = 0; j < keys.length; j++) if (keys[j][0] === k) { row = j + 1; break; } }
  if (row < 0) row = n + 1;
  var w = Math.max(sh.getLastColumn(), parts.length + 1), vals = [k].concat(parts);
  while (vals.length < w) vals.push('');
  sh.getRange(row, 1, 1, w).setValues([vals]);
  var m = setAll_(); m[k] = v; cPut_('settings', m);
}
function brandSet_() {
  var b = getSet_('brand', null) || {}, o = {};
  Object.keys(BRAND_DEF).forEach(function (k) { o[k] = b[k] !== undefined && b[k] !== '' ? b[k] : BRAND_DEF[k]; });
  var off = props_().getProperty('OFFICE'); if (off && !b.office) o.office = off;
  var ps = {}; PS_LIST.forEach(function (p) { ps[p] = (b.ps && b.ps[p]) || PS_MR[p]; }); o.ps = ps;
  return o;
}
/** लॉगिनपूर्वी (splash / लॉगिन पान) दिसणारी माहिती: लोगो, नावे, version */
function brand() { var b = brandSet_(); b.ver = VERSION; return b; }
function heads_() { var h = getSet_('heads', null); return h && h.length ? h : HEADS_DEF; }
function bhagRules_() { var r = getSet_('bhag', null) || {}, o = {}; Object.keys(BHAG_DEF).forEach(function (k) { o[k] = r[k] || BHAG_DEF[k]; }); return o; }
function ios_() { return getSet_('ios', null) || {}; }
function cfg_(k, def) { var v = getSet_(k, null); return v == null ? def : v; }
function letters_() { var L = cfg_('letters', {}), o = {}; Object.keys(LETTER_DEF).forEach(function (k) { o[k] = Object.assign({}, LETTER_DEF[k], L[k] || {}); }); return o; }
function adc_() { var r = getSet_('adc', null); return r && r.length ? r : DEFAULT_ADC.slice(); }
function reasons_() {
  var r = getSet_('reasons', null); if (r && r.length) return r;
  try { r = JSON.parse(props_().getProperty('REASONS') || 'null'); if (r && r.length) return r; } catch (e) {}
  return DEFAULT_REASONS.slice();
}

/* ---------- यूजर / लॉगिन ---------- */
function props_() { return PropertiesService.getScriptProperties(); }
function newKey_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 16); }
function users_() { try { return JSON.parse(props_().getProperty('USERS') || '{}') || {}; } catch (e) { return {}; } }
function saveUsers_(u) { props_().setProperty('USERS', JSON.stringify(u)); }
function hex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
function hash_(salt, pw) {
  var h = salt + '|' + pw;
  for (var i = 0; i < 200; i++) h = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + h, Utilities.Charset.UTF_8));
  return h;
}
/* v10.3: मजबूत hash (HASH_N फेऱ्या). जुन्या पद्धतीचे पासवर्ड पुढच्या यशस्वी लॉगिनला आपोआप नवीन पद्धतीत जातात. */
var HASH_N = 3000;
function hash2_(salt, pw, n) {
  var A = Utilities.DigestAlgorithm.SHA_256, s = Utilities.newBlob(salt + '|').getBytes(), h = Utilities.computeDigest(A, salt + '|' + pw, Utilities.Charset.UTF_8);
  for (var i = 0; i < n; i++) h = Utilities.computeDigest(A, s.concat(h));
  return hex_(h);
}
function pwOk_(u, pw) { return !!u && !!u.hash && (u.it ? hash2_(u.salt, pw, u.it) : hash_(u.salt, pw)) === u.hash; }
function setPw_(u, pw) { u.salt = newKey_(); u.it = HASH_N; u.hash = hash2_(u.salt, pw, HASH_N); u.v = (u.v || 0) + 1; }
/* सुरक्षा नोंद: लॉगिन, चुकीचे प्रयत्न, lock (SECLOG पत्रक; फक्त SDPO ला दिसते) */
var SEC_COLS = ['time', 'id', 'event', 'detail'];
function secLog_(id, ev, detail) { try { sheet_('SECLOG', SEC_COLS).appendRow([now_(), String(id).slice(0, 30), ev, String(detail || '').slice(0, 200)]); } catch (e) {} }
/* v10.7: संशयास्पद हालचाली: SDPO ला इशारा देणाऱ्या घटना */
var SEC_ALERT = { FAIL: 1, LOCK: 1, NEWDEV: 1, EXPSPREE: 1, EXPNIGHT: 1, DELSPREE: 1 };
function secRecent_() {
  try {
    var sh = sheet_('SECLOG', SEC_COLS), n = sh.getLastRow(); if (n < 2) return { rows: [], bad: 0, kinds: {} };
    var from = Math.max(2, n - 399), cut = Utilities.formatDate(new Date(new Date().getTime() - 864e5), TZ, 'yyyy-MM-dd HH:mm:ss');
    var rows = sh.getRange(from, 1, n - from + 1, 4).getDisplayValues().reverse(), kinds = {}, bad = 0;
    rows.forEach(function (r) { if (r[0] >= cut && SEC_ALERT[r[2]]) { bad++; kinds[r[2]] = (kinds[r[2]] || 0) + 1; } });
    return { rows: rows.slice(0, 80), bad: bad, kinds: kinds };
  } catch (e) { return { rows: [], bad: 0, kinds: {} }; }
}
/* फोन / ब्राउझरची ओळख (आवृत्ती क्रमांक वगळून, म्हणजे update झाल्यावर "नवीन फोन" इशारा येत नाही) */
function secSig_(dev) { return String(dev || '').replace(/^Noting\s*•\s*/, '').replace(/\/[\d.]+/g, '').replace(/\b(Android|iPhone OS|Windows NT|Mac OS X)\s+[\d._]+/g, '$1').replace(/\s+/g, ' ').trim().slice(0, 80); }
function secNight_() { var h = +Utilities.formatDate(new Date(), TZ, 'H'); return h >= 23 || h < 5; }
/* एका तासात limit वेळा झाल्यास एकदा इशारा */
function secCount_(id, kind, limit, ev, what) {
  try { var c = CacheService.getScriptCache(), k = 'sc_' + kind + '_' + id, n = Number(c.get(k) || 0) + 1; c.put(k, String(n), 3600); if (n === limit) secLog_(id, ev, 'एका तासात ' + n + ' वेळा ' + what); } catch (e) {}
}
/* नवीन फोन / ब्राउझरवरून लॉगिन: यूजरचे मागील 6 फोन लक्षात (पहिल्यांदा फक्त नोंद, इशारा नाही) */
function secDevice_(id, dev, night) {
  var sig = secSig_(dev); if (!sig) return;
  try {
    var P = props_(), k = 'DEV_' + id, list = null; try { list = JSON.parse(P.getProperty(k) || 'null'); } catch (e) { }
    var known = !!list; list = list || [];
    if (known && !list.some(function (x) { return x.s === sig; })) secLog_(id, 'NEWDEV', 'नवीन फोन / ब्राउझर: ' + dev + (night ? ' • रात्री' : ''));
    list = list.filter(function (x) { return x.s !== sig; }); list.unshift({ s: sig, t: today_() });
    P.setProperty(k, JSON.stringify(list.slice(0, 6)));
  } catch (e) { }
}
/* v10.3: सुरुवातीचा पासवर्ड 10 अक्षरी (गोंधळ होणारी अक्षरे 0/O, 1/I/l वगळून) */
function randPw_() { var A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', h = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''), o = ''; for (var i = 0; i < 10; i++) o += A.charAt(parseInt(h.substr(i * 3, 3), 16) % A.length); return o; }
function secret_() {
  var p = props_(), s = p.getProperty('SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('SECRET', s); }
  return s;
}
function sign_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, secret_())); }
function makeToken_(id, u, days) {
  var body = Utilities.base64EncodeWebSafe(JSON.stringify({ u: id, v: u.v, e: new Date().getTime() + days * 864e5 }), Utilities.Charset.UTF_8);
  return body + '.' + sign_(body);
}
function auth_(t) {
  t = String(t || ''); var i = t.indexOf('.');
  if (i < 1 || sign_(t.slice(0, i)) !== t.slice(i + 1)) throw new Error(LOGIN_ERR);
  var d;
  try { d = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(t.slice(0, i))).getDataAsString('UTF-8')); } catch (e) { throw new Error(LOGIN_ERR); }
  var u = users_()[d.u];
  if (!u || !u.on || u.v !== d.v || d.e < new Date().getTime()) throw new Error(LOGIN_ERR);
  var R = ROLE[u.role] || ROLE.PSV;
  return { id: d.u, role: ROLE[u.role] ? u.role : 'PSV', ps: R.all ? '' : u.ps, name: u.name, post: u.post || '', init: !!u.init, all: !!R.all, w: !!R.w, admin: !!R.admin };
}
function whoName_(who) { return who.name + ' (' + who.id + ')'; }
function usersPub_() {
  var U = users_();
  return Object.keys(U).sort().map(function (id) { var u = U[id]; return { id: id, name: u.name, post: u.post || '', mob: u.mob || '', role: u.role, ps: u.ps || '', on: !!u.on, init: u.init || '' }; });
}

/** लॉगिन: यूजर आयडी + पासवर्ड. remember = 30 दिवस, नाहीतर 1 दिवस */
/* v10.8: SDPO साठी दुसरी पायरी. गुप्त कोड लावला असेल तर नवीन (विश्वास न ठेवलेल्या) फोन / संगणकावर पासवर्डनंतर तो कोडही लागतो.
   कोड बरोबर दिल्यावर त्या फोनला "विश्वासू" टोकन (dt) मिळते; पासवर्ड रीसेट / सर्व ठिकाणांहून लॉगआउट केल्यावर सर्व टोकन रद्द. */
function devTok_(id, u) { return sign_('dev|' + id + '|' + (u.dk || 0) + '|' + ((u.c2 || {}).s || '')); }
/** SDPO गुप्त कोड विसरल्यास: Apps Script editor मधून हे function एकदा चालवा (सर्व यूजरचा गुप्त कोड बंद होतो; पासवर्ड तसेच राहतात) */
function sdpoCodeReset() { var U = users_(); Object.keys(U).forEach(function (k) { delete U[k].c2; U[k].dk = (U[k].dk || 0) + 1; }); saveUsers_(U); secLog_('*', 'CODEOFF', 'editor मधून गुप्त कोड बंद'); return 'गुप्त कोड बंद केला'; }
function login(id, pw, remember, dev, dt, code) {
  id = clean_(id, 30).toUpperCase(); pw = String(pw || '').slice(0, 200); dev = clean_(dev, 120);
  var cache = CacheService.getScriptCache(), fk = 'fail_' + id, fails = Number(cache.get(fk) || 0);
  if (fails >= 8) throw new Error('खूप वेळा चुकीचा पासवर्ड. 15 मिनिटांनी पुन्हा प्रयत्न करा.');
  var U = users_(), u = U[id];
  if (!u || !u.on || !pwOk_(u, pw)) {
    cache.put(fk, String(fails + 1), 900);
    if (fails + 1 === 3 || fails + 1 === 8) secLog_(id, fails + 1 === 8 ? 'LOCK' : 'FAIL', (fails + 1) + ' चुकीचे प्रयत्न' + (u ? '' : ' (असा यूजर नाही)') + (dev ? ' • ' + dev : ''));
    throw new Error('यूजर आयडी किंवा पासवर्ड चुकीचा');
  }
  if (u.c2 && String(dt || '') !== devTok_(id, u)) { // पासवर्ड बरोबर, पण फोन विश्वासू नाही: गुप्त कोड हवा
    code = String(code || '').slice(0, 100);
    if (!code) throw new Error('CODE: नवीन फोन / संगणक. तुमचा गुप्त कोड टाका.');
    if (hash2_(u.c2.s, code, HASH_N) !== u.c2.h) {
      cache.put(fk, String(fails + 1), 900);
      secLog_(id, 'FAIL', 'गुप्त कोड चुकीचा (पासवर्ड बरोबर होता!)' + (dev ? ' • ' + dev : ''));
      throw new Error('CODE: गुप्त कोड चुकीचा');
    }
  }
  cache.remove(fk);
  if (!u.it) { try { u.it = HASH_N; u.hash = hash2_(u.salt, pw, HASH_N); saveUsers_(U); } catch (e) {} } // जुना hash → नवीन (पासवर्ड तोच, token रद्द होत नाहीत)
  var night = secNight_();
  secDevice_(id, dev, night);
  secLog_(id, 'LOGIN', (remember ? '7 दिवस' : '1 दिवस') + (dev ? ' • ' + dev : '') + (night ? ' • रात्री' : ''));
  return { token: makeToken_(id, u, remember ? 7 : 1), id: id, init: !!u.init, dt: u.c2 ? devTok_(id, u) : '' };
}

function webUrl_() { var w = props_().getProperty('WEB_URL'); return w === 'off' || /github.io/i.test(String(w || '')) ? '' : (w || WEB_DEF); }
function appUrl_() {
  var u = props_().getProperty('APP_URL') || '';
  if (!u) { var g = ScriptApp.getService().getUrl() || ''; if (/\/exec$/.test(g)) u = g; }
  return u;
}

/**
 * एकदाच चालवा (कोड बदलल्यानंतर): शीट्स, 8 यूजर, LINKS शीट तयार करते आणि व्हर्जन 4 चा डेटा सुधार (Head नावे) एकदाच करते.
 * पुन्हा चालवले तरी पासवर्ड बदलत नाहीत.
 */
function setup() {
  var sh = casesSheet_(); logSheet_();
  ['date', 'csDate', 'ccDate', 'closeDate', 'created', 'updated', 'ccNo', 'closeNo', 'id', 'bhag'].forEach(function (c) {
    sh.getRange(1, COLS.indexOf(c) + 1, sh.getMaxRows(), 1).setNumberFormat('@');
  });
  var ls = ss_().getSheetByName('LINKS') || ss_().insertSheet('LINKS');
  ['B8', 'B2'].forEach(function (a) {
    var m = /^(https:\/\/script\.google\.com\/\S+?\/exec)/.exec(String(ls.getRange(a).getValue() || '').trim());
    if (m) props_().setProperty('APP_URL', m[1]);
  });
  var b5 = String(ls.getRange('B5').getValue() || '').trim(), webApp = /^https:\/\/\S+$/.exec(b5);
  if (webApp && webApp[0].indexOf('script.google.com') < 0) props_().setProperty('WEB_URL', webApp[0]);
  else if (/^(off|बंद)$/i.test(b5)) props_().setProperty('WEB_URL', 'off');
  var U = users_(), seed = [
    ['SDPO', 'SDPO कार्यालय क्राईम रायटर', 'SDPO', ''], ['SDPO-SIR', 'उपविभागीय पोलीस अधिकारी', 'SDPOV', ''],
    ['BELA', 'बेला क्राईम रायटर', 'PS', 'BELA'], ['BORI', 'बोरी क्राईम रायटर', 'PS', 'BORI'], ['MIDC', 'एमआयडीसी क्राईम रायटर', 'PS', 'MIDC'],
    ['BELA-PI', 'बेला पोलीस निरीक्षक', 'PSV', 'BELA'], ['BORI-PI', 'बोरी पोलीस निरीक्षक', 'PSV', 'BORI'], ['MIDC-PI', 'एमआयडीसी पोलीस निरीक्षक', 'PSV', 'MIDC']];
  if (!props_().getProperty('USERS_V4')) {
    seed.forEach(function (s) {
      if (U[s[0]]) return;
      U[s[0]] = { name: s[1], role: s[2], ps: s[3], on: 1, init: randPw_() }; setPw_(U[s[0]], U[s[0]].init);
    });
    saveUsers_(U); props_().setProperty('USERS_V4', '1');
  }
  try { authorizeFir(); } catch (e) {}
  secret_(); cDel_('rows'); cDel_('log'); cDel_('settings');
  var fixed = upgradeV4_(); upgradeV5_();
  var url = appUrl_(), web = webUrl_();
  var out = [
    ['काय', 'माहिती', ''],
    ['ॲप लिंक (Apps Script)', url || '⚠ लिंक अजून तयार नाही: खाली B8 मध्ये /exec ने संपणारी Web app URL पेस्ट करा व setup पुन्हा चालवा', ''],
    ['', '', ''], ['', '', ''],
    ['स्वतःचे ॲप लिंक (सर्वांनी हीच वापरावी)', web || 'off', 'जुनी लिंक उघडल्यास इथे पाठवले जाते. बंद करण्यासाठी off लिहा.'],
    ['', '', ''], ['', '', ''],
    ['Web app URL (/exec)', url || 'Deploy → Manage deployments मधील Web app URL इथे पेस्ट करा', 'Apps Script लिंक थेट उघडायची असल्यास शेवटी ?stay=1 जोडा'],
    ['', '', ''],
    ['यूजर आयडी', 'सुरुवातीचा पासवर्ड (पहिल्या लॉगिननंतर बदलावा लागतो)', 'कोणासाठी']
  ];
  usersPub_().forEach(function (u) { out.push([u.id, u.init || '(स्वतः बदललेला)', u.name + ' • ' + (ROLE[u.role] || {}).l + (u.on ? '' : ' • बंद')]); });
  ls.clear();
  ls.getRange(1, 1, out.length, 3).setValues(out);
  ls.getRange(1, 1, 1, 3).setFontWeight('bold'); ls.getRange('A8').setFontWeight('bold'); ls.getRange(10, 1, 1, 3).setFontWeight('bold');
  ls.setColumnWidth(1, 200); ls.setColumnWidth(2, 640); ls.setColumnWidth(3, 320);
  Logger.log('ॲप लिंक: ' + (url || 'अजून नाही (B8 मध्ये /exec URL पेस्ट करा)') + (fixed >= 0 ? ' • Head नावे दुरुस्त: ' + fixed + ' गुन्हे' : ''));
}

/** व्हर्जन 4 डेटा सुधार (एकदाच): आधी CASES ची प्रत, मग Head चे स्पेलिंग व 285 BNS → DANGER OBSTRUCTION */
function upgradeV4_() {
  if (props_().getProperty('V4_DATA')) return -1;
  var ss = ss_(), sh = casesSheet_(), rows = readAll_(), n = 0;
  if (rows.length) {
    var name = 'CASES_v3_प्रत_' + today_();
    if (!ss.getSheetByName(name)) sh.copyTo(ss).setName(name);
    rows.forEach(function (r) {
      var o = toObj_(r), h = normHead_(o.type, o.head, o.kalam);
      if (h.head !== o.head || h.type !== o.type) { r[COLS.indexOf('head')] = h.head; r[COLS.indexOf('type')] = h.type; n++; }
    });
    if (n) sh.getRange(2, 1, rows.length, COLS.length).setValues(rows);
    cDel_('rows');
  }
  props_().setProperty('V4_DATA', today_());
  if (n) logSheet_().appendRow([now_(), 'setup (व्हर्जन 4)', '', '', 'Head दुरुस्ती', 'Head स्पेलिंग / 285 नियम', n + ' गुन्हे']);
  return n;
}

/** व्हर्जन 5 (एकदाच): CASES ची प्रत आणि नवीन रकाने (sub, doc) */
function upgradeV5_() {
  if (props_().getProperty('V5_DATA')) return;
  var ss = ss_(), sh = casesSheet_(), name = 'CASES_v4_प्रत_' + today_();
  if (sh.getLastRow() > 1 && !ss.getSheetByName(name)) sh.copyTo(ss).setName(name);
  sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold');
  props_().setProperty('V5_DATA', today_());
}
/** Drive / OCR परवानगीसाठी: Apps Script मध्ये हे एकदा ▶ Run करा (setup सोबत आपोआप) */
function authorizeFir() { return firFolder_().getName(); }
function firFolder_() { var it = DriveApp.getFoldersByName('Pending App FIR PDF'); return it.hasNext() ? it.next() : DriveApp.createFolder('Pending App FIR PDF'); }

/** Head चे बरोबर नाव (जुनी नावे → नवीन) आणि 285 BNS / 283 IPC असलेला MV ACT → DANGER OBSTRUCTION (IPC-BNS) */
function normHead_(type, head, kalam) {
  head = clean_(head, 80); if (type === 'AD' || !head) return { type: type, head: head };
  var H = String(head).toUpperCase().replace(/\s+/g, ' '), list = heads_(), hit = null;
  for (var i = 0; i < list.length && !hit; i++) {
    if (list[i].h === H) hit = list[i];
    else for (var j = 0; j < (list[i].a || []).length; j++) if (list[i].a[j] === H) { hit = list[i]; break; }
  }
  var out = { type: type, head: hit ? hit.h : H };
  if (out.head === 'MV ACT' && /(^|\D)(285|283)(\D|$)/.test(String(kalam || '')) && !/(^|\D)185(\D|$)/.test(String(kalam || '').replace(/(^|\D)(285|283)(\D|$)/g, ' '))) {
    out.head = 'DANGER OBSTRUCTION'; out.type = 'IPC-BNS';
  }
  return out;
}

/* ---------- Read ---------- */
function getData(t, fresh) {
  var who = auth_(t), rows = rows_(!!fresh), log = logs_(!!fresh);
  if (fresh) { cDel_('settings'); SET_MEMO = null; }
  if (!who.all) {
    rows = rows.filter(function (r) { return r[1] === who.ps; });
    log = log.filter(function (r) { return r[2] === who.ps; });
  }
  var mob = mobs_(), myMob = {}, ios = ios_(), myIos = {}, mr = mrs_(), myMr = {};
  Object.keys(mob).forEach(function (k) { if (who.all || k.split('|')[0] === who.ps) myMob[k] = mob[k]; });
  Object.keys(mr).forEach(function (k) { if (who.all || k.split('|')[0] === who.ps) myMr[k] = mr[k]; });
  Object.keys(ios).forEach(function (p) { if (who.all || p === who.ps) myIos[p] = ios[p]; });
  var b = brandSet_(), pl = cfg_('places', {}), myPlaces = {};
  Object.keys(pl).forEach(function (p) { if (who.all || p === who.ps) myPlaces[p] = pl[p]; });
  return {
    rpt: ntRpt_(who), v: VERSION, role: who.role, ps: who.ps, can: { all: who.all, w: who.w, admin: who.admin },
    user: { id: who.id, name: who.name, post: who.post, init: who.init, c2: !!(users_()[who.id] || {}).c2 },
    psList: PS_LIST, psMr: b.ps, types: TYPES, cols: COLS, rows: rows, log: log,
    today: today_(), now: now_(), ccReason: CC_REASON, reasons: reasons_(), adc: adc_(), codes: CODES, codeOrder: CODE_ORDER, closeAd: CLOSE_AD,
    office: b.office, brand: b, mob: myMob, iomr: myMr, ios: myIos, heads: heads_(), bhag: bhagRules_(), oldG: OLD_G,
    bk: who.admin ? { last: props_().getProperty('LAST_BACKUP') || '', daily: props_().getProperty('BACKUP_DAILY') === '1' ? 1 : 0 } : null, roles: ROLE, url: appUrl_(), web: webUrl_(), users: who.admin ? usersPub_() : null, sec: who.admin ? secRecent_() : null,
    places: myPlaces, kalams: cfg_('kalams', KALAMS_DEF), ughad: cfg_('ughad', null), kalamsReq: KALAMS_REQ, subs: cfg_('subs', SUBS_DEF), letters: letters_(), hsec: cfg_('hsec', HSEC_DEF), ltdoc: cfg_('ltdoc', {}), krules: cfg_('krules', []), hok: cfg_('hok', {}), delKinds: DEL_KINDS, rankw: Object.assign({}, RANKW_DEF, cfg_('rankw', {})), nkl: Object.assign({}, NKL_DEF_, cfg_('nkl', {})), adr: (function () { var a = cfg_('adr', null); return a && a.length ? a : ADR_DEF_; })()
  };
}
/** IO चे मराठी नाव (फक्त पत्रांसाठी; Sheet व SP ऑफिसच्या याद्यांत इंग्रजी नावच राहते) */
function mrs_() { try { return JSON.parse(props_().getProperty('IO_MR') || '{}') || {}; } catch (e) { return {}; } }
var RANK_MR = { WPSI: 'मपोउपनि', PSI: 'पोउपनि', API: 'सपोनि', PI: 'पोनि', ASI: 'सफौ', WASI: 'मसफौ', HC: 'पोहवा', WHC: 'मपोहवा', NPC: 'नापोशि', WNPC: 'मनापोशि', PC: 'पोशि', WPC: 'मपोशि', LPC: 'मपोशि', PN: 'पोना', DYSP: 'उपविपोअ', SDPO: 'उपविपोअ' };
var LET_MR = { A: 'ए', B: 'बी', C: 'सी', D: 'डी', E: 'ई', F: 'एफ', G: 'जी', H: 'एच', I: 'आय', J: 'जे', K: 'के', L: 'एल', M: 'एम', N: 'एन', O: 'ओ', P: 'पी', Q: 'क्यू', R: 'आर', S: 'एस', T: 'टी', U: 'यू', V: 'व्ही', W: 'डब्ल्यू', X: 'एक्स', Y: 'वाय', Z: 'झेड' };
/** "HC/412 S. R. MESHRAM" → "पोहवा/412 एस. आर. मेश्राम" (सूचना; वापरकर्ता बदलू शकतो) */
function ioMr_(n) {
  n = String(n || '').trim(); if (!n || /[\u0900-\u097F]/.test(n)) return n;
  var m = /^([A-Z]{2,5})\.?\s*(?:\/\s*|(?:B\.?\s?NO\.?|NO\.?)\s*)?(\d{1,6})?\s*[-.,]?\s*(.*)$/i.exec(n), rank = '', num = '', rest = n;
  if (m && RANK_MR[m[1].toUpperCase()]) { rank = RANK_MR[m[1].toUpperCase()]; num = m[2] || ''; rest = m[3] || ''; }
  var parts = rest.replace(/\./g, '. ').split(/\s+/).filter(Boolean), out = [], words = [];
  function flush() { if (!words.length) return; var w = words.join(' '); words = []; var t = w; try { t = LanguageApp.translate(w.toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }), 'en', 'mr') || w; } catch (e) {} out.push(t); }
  parts.forEach(function (x) { var l = x.replace(/\.$/, ''); if (/^[A-Z]$/i.test(l)) { flush(); out.push((LET_MR[l.toUpperCase()] || l) + '.'); } else words.push(l); });
  flush();
  return ((rank ? rank + (num ? '/' + num : '') + ' ' : num ? num + ' ' : '') + out.join(' ')).trim();
}
function mobs_() { try { return JSON.parse(props_().getProperty('IO_MOB') || '{}') || {}; } catch (e) { return {}; } }

/* ---------- Write ---------- */
function clean_(v, max) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max || 300); }
function isDate_(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00').getTime()); }
function needDate_(s, label) {
  s = clean_(s, 10);
  if (!isDate_(s)) throw new Error(label + ' बरोबर भरा');
  if (s > today_()) throw new Error(label + ' भविष्यातील असू शकत नाही');
  return s;
}
function accCount_(v, need) {
  v = clean_(v, 5);
  if (v === '') { if (need) throw new Error('CC साठी आरोपी संख्या भरणे आवश्यक'); return ''; }
  var n = Number(v);
  if (!(n >= 0 && n <= 500 && Math.floor(n) === n) || (need && n < 1)) throw new Error('आरोपी संख्या बरोबर भरा');
  return n;
}
function dupKey_(o) { return [o.ps, o.type === 'AD' ? 'AD' : 'CR', Number(o.year), Number(o.crno)].join('|'); }
function label_(o) { return (PS_MR[o.ps] || o.ps) + ' ' + (o.type === 'AD' ? 'मर्ग' : 'अप.') + ' ' + o.crno + '/' + o.year + ' (' + o.type + ')'; }
function adminOnly_(who) { if (!who.admin) throw new Error('हा अधिकार फक्त SDPO कार्यालयाला (मुख्य प्रशासक) आहे'); }
function list_(s) { var seen = {}, out = []; String(s || '').split(/[,\n]/).forEach(function (x) { x = clean_(x, 12); if (x && !seen[x]) { seen[x] = 1; out.push(x); } }); return out.join(', '); }

/** यूजर व सेटिंग्ज संबंधी क्रिया (गुन्ह्याशी संबंधित नाहीत) */
function settingAct_(who, action, p) {
  if (action === 'mypw') {
    var U = users_(), u = U[who.id];
    var pc = CacheService.getScriptCache(), pk = 'pwf_' + who.id, pf = Number(pc.get(pk) || 0);
    if (pf >= 8) throw new Error('खूप वेळा चुकीचा जुना पासवर्ड. 15 मिनिटांनी पुन्हा प्रयत्न करा.');
    if (!pwOk_(u, String(p.old || ''))) { pc.put(pk, String(pf + 1), 900); throw new Error('जुना पासवर्ड चुकीचा'); }
    pc.remove(pk);
    var pw = String(p.pw || '');
    if (pw.length < 8) throw new Error('नवीन पासवर्ड किमान 8 अक्षरी हवा');
    if (pw.length > 100) throw new Error('पासवर्ड फार लांब आहे');
    if (pw === String(p.old)) throw new Error('नवीन पासवर्ड जुन्यापेक्षा वेगळा हवा');
    if (/^(.)\1+$/.test(pw) || '0123456789012345'.indexOf(pw) >= 0 || '9876543210987654'.indexOf(pw) >= 0 || pw.toLowerCase() === String(who.id).toLowerCase() || /^(password|qwerty|police)/i.test(pw)) throw new Error('हा पासवर्ड फार सोपा आहे. दुसरा निवडा.');
    setPw_(u, pw); delete u.init; saveUsers_(U);
    log_(who, '', '', 'पासवर्ड बदल', whoName_(who), '');
    secLog_(who.id, 'PWCHANGE', '');
    return { token: makeToken_(who.id, u, p.remember ? 7 : 1) };
  }
  if (action === 'my2fa') { // v10.8: स्वतःचा गुप्त कोड लावणे / बदलणे / बंद करणे (फक्त SDPO; चालू पासवर्ड लागतो)
    adminOnly_(who);
    var U9 = users_(), u9 = U9[who.id], c9 = CacheService.getScriptCache(), k9 = 'pwf_' + who.id, f9 = Number(c9.get(k9) || 0);
    if (f9 >= 8) throw new Error('खूप वेळा चुकीचा पासवर्ड. 15 मिनिटांनी पुन्हा प्रयत्न करा.');
    if (!pwOk_(u9, String(p.pw || ''))) { c9.put(k9, String(f9 + 1), 900); throw new Error('चालू पासवर्ड चुकीचा'); }
    c9.remove(k9);
    var cd = String(p.code || '');
    if (!cd) { delete u9.c2; u9.dk = (u9.dk || 0) + 1; saveUsers_(U9); secLog_(who.id, 'CODEOFF', ''); log_(who, '', '', 'गुप्त कोड बंद', whoName_(who), ''); return { c2: false, dt: '' }; }
    if (cd.length < 6 || cd.length > 100) throw new Error('गुप्त कोड किमान 6 अक्षरी हवा');
    if (cd === String(p.pw) || /^(.)\1+$/.test(cd) || '0123456789012345'.indexOf(cd) >= 0 || cd.toLowerCase() === String(who.id).toLowerCase()) throw new Error('हा कोड फार सोपा आहे किंवा पासवर्डसारखाच आहे. दुसरा निवडा.');
    var s9 = newKey_(); u9.c2 = { s: s9, h: hash2_(s9, cd, HASH_N) }; u9.dk = (u9.dk || 0) + 1; saveUsers_(U9);
    secLog_(who.id, 'CODEON', ''); log_(who, '', '', 'गुप्त कोड लावला', whoName_(who), '');
    return { c2: true, dt: devTok_(who.id, u9) };
  }
  if (action === 'iomob') {
    if (!who.w) throw new Error('तुम्हाला फक्त पाहण्याचा अधिकार आहे');
    var ps = !who.all ? who.ps : clean_(p.ps).toUpperCase(), io = clean_(p.io, 80).toUpperCase(), mob = clean_(p.mob, 15).replace(/\D/g, '');
    if (PS_LIST.indexOf(ps) < 0 || !io) throw new Error('पो.स्टे. / IO निवडा');
    if (mob.length === 12 && mob.slice(0, 2) === '91') mob = mob.slice(2);
    if (mob && !/^[6-9]\d{9}$/.test(mob)) throw new Error('मोबाईल नंबर 10 अंकी हवा');
    var M = mobs_(); if (mob) M[ps + '|' + io] = mob; else delete M[ps + '|' + io];
    props_().setProperty('IO_MOB', JSON.stringify(M));
    if (p.mr !== undefined) { var R = mrs_(), mr = clean_(p.mr, 100); if (mr) R[ps + '|' + io] = mr; else delete R[ps + '|' + io]; props_().setProperty('IO_MR', JSON.stringify(R)); }
    return { ok: true };
  }
  if (action === 'translit') {
    if (!who.w) throw new Error('तुम्हाला फक्त पाहण्याचा अधिकार आहे');
    var T = {}; (p.names || []).slice(0, 80).forEach(function (n) { n = clean_(n, 80); if (n && !T[n]) T[n] = ioMr_(n); });
    return { mr: T };
  }
  if (action === 'docpdf') return docPdf_(who, p);
  var psOwn = who.w && !who.all && (action === 'ios' || (action === 'cfg' && String(p.key) === 'places'));
  if (psOwn) p.ps = who.ps; else adminOnly_(who);
  if (action === 'ltdoc') {
    var LD = cfg_('ltdoc', {}), lk2 = String(p.which || '');
    if (!LETTER_DEF[lk2]) throw new Error('पत्र निवडा');
    var did = docId_(p.url);
    if (!did) delete LD[lk2];
    else { var dn; try { dn = DocumentApp.openById(did).getName(); } catch (e) { throw new Error('हा Google Doc उघडता आला नाही. लिंक तपासा किंवा Apps Script मध्ये authorizeDocs एकदा चालवा. (' + e.message + ')'); } LD[lk2] = { id: did, name: dn }; }
    putSet_('ltdoc', LD); log_(who, '', '', 'सेटिंग्ज', 'पत्र नमुना (Google Docs)', lk2 + (did ? ' जोडला' : ' काढला'));
    return { ltdoc: LD };
  }
  if (action === 'ltdocnew') {
    var lk3 = String(p.which || ''); if (!LETTER_DEF[lk3]) throw new Error('पत्र निवडा');
    var L3 = letters_()[lk3], nd = DocumentApp.create(L3.title + ' नमुना (Pending App)'), bd = nd.getBody();
    bd.setMarginTop(50).setMarginBottom(50).setMarginLeft(60).setMarginRight(50);
    function para(t, al, bold) { String(t || '').split('\n').forEach(function (ln) { var x = bd.appendParagraph(ln); if (al) x.setAlignment(al); if (bold) x.setBold(true); }); }
    var C = DocumentApp.HorizontalAlignment.CENTER, R = DocumentApp.HorizontalAlignment.RIGHT;
    para(L3.head, C, true); para(L3.ref + '\t\tदिनांक: {तारीख}', null); bd.appendParagraph('');
    para(L3.to); bd.appendParagraph(''); para(L3.subject, null, true); bd.appendParagraph('');
    String(L3.body || '').split('\n').forEach(function (ln) { var x = bd.appendParagraph(ln); x.setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY); });
    bd.appendParagraph(''); bd.appendParagraph('');
    para([L3.signName, L3.signPost, L3.signPlace].filter(String).join('\n'), R);
    if (L3.cc) { bd.appendParagraph(''); para(L3.cc); }
    var f0 = bd.getChild(0); if (bd.getNumChildren() > 1 && f0.getType() === DocumentApp.ElementType.PARAGRAPH && !f0.asParagraph().getText()) f0.removeFromParent();
    nd.saveAndClose();
    var LD3 = cfg_('ltdoc', {}); LD3[lk3] = { id: nd.getId(), name: nd.getName() }; putSet_('ltdoc', LD3);
    log_(who, '', '', 'सेटिंग्ज', 'पत्र नमुना (Google Docs)', lk3 + ' नवीन नमुना तयार');
    return { ltdoc: LD3, url: nd.getUrl() };
  }
  if (action === 'backup') {
    var on = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'weeklyBackup'; });
    if (p.on) { on.forEach(function (t) { ScriptApp.deleteTrigger(t); }); ScriptApp.newTrigger('weeklyBackup').timeBased().everyDays(1).atHour(23).create(); props_().setProperty('BACKUP_DAILY', '1'); }
    if (p.on === 0) { on.forEach(function (t) { ScriptApp.deleteTrigger(t); }); props_().deleteProperty('BACKUP_DAILY'); }
    if (p.now) weeklyBackup();
    var st = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'weeklyBackup'; });
    if (p.on !== undefined || p.now) log_(who, '', '', 'सेटिंग्ज', 'बॅकअप', p.now ? 'आत्ता बॅकअप' : st ? 'रोजचा बॅकअप चालू' : 'बॅकअप बंद');
    return { backup: { on: st, daily: st && props_().getProperty('BACKUP_DAILY') === '1' ? 1 : 0, last: props_().getProperty('LAST_BACKUP') || '', err: props_().getProperty('BACKUP_ERR') || '' } };
  }
  if (action === 'brand') {
    var cur = getSet_('brand', null) || {}, nb = {};
    ['title', 'city', 'app', 'appEn', 'office', 'sign'].forEach(function (k) { nb[k] = clean_(p[k] !== undefined ? p[k] : cur[k], 120); });
    nb.ps = {}; PS_LIST.forEach(function (x) { nb.ps[x] = clean_((p.ps || {})[x] || (cur.ps || {})[x] || PS_MR[x], 40); });
    nb.logo = p.logo !== undefined ? String(p.logo || '') : (cur.logo || '');
    if (nb.logo && (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/.test(nb.logo) || nb.logo.length > 400000)) throw new Error('लोगो PNG / JPG चित्र हवे (लहान आकार)');
    putSet_('brand', nb); props_().setProperty('OFFICE', nb.office || BRAND_DEF.office);
    log_(who, '', '', 'सेटिंग्ज', 'ॲपचे नाव / लोगो बदलला', '');
    return { brand: brand() };
  }
  if (action === 'heads') {
    var seenH = {}, hl = [];
    (p.list || []).forEach(function (x) {
      var h = clean_(x.h, 80).toUpperCase(); if (!h || seenH[h]) return; seenH[h] = 1;
      var t = TYPES.indexOf(x.t) >= 0 && x.t !== 'AD' ? x.t : 'IPC-BNS';
      var g = t === 'IPC-BNS' ? (['15', '6', 'K'].indexOf(x.g) >= 0 ? x.g : '15') : t === 'SLL' ? (x.g === 'J' ? 'J' : 'O6') : 'D';
      var a = []; (x.a || []).forEach(function (y) { y = clean_(y, 80).toUpperCase(); if (y && y !== h && a.indexOf(y) < 0) a.push(y); });
      hl.push({ h: h, t: t, g: g, a: a });
    });
    if (!hl.length) throw new Error('किमान एक Head हवा');
    putSet_('heads', hl);
    log_(who, '', '', 'सेटिंग्ज', 'Head यादी बदलली', hl.length + ' Head');
    return { heads: hl };
  }
  if (action === 'bhag') {
    var nr = {}; Object.keys(BHAG_DEF).forEach(function (k) { nr[k] = list_(p[k]); });
    putSet_('bhag', nr);
    log_(who, '', '', 'सेटिंग्ज', 'भाग नियम बदलले', JSON.stringify(nr));
    return { bhag: nr };
  }
  if (action === 'ios') {
    var I = ios_(), pp = clean_(p.ps).toUpperCase();
    if (PS_LIST.indexOf(pp) < 0) throw new Error('पो.स्टे. निवडा');
    var seenI = {}, il = [], mrIn = {};
    (p.list || []).forEach(function (x) {
      var n = clean_(x.n, 80).toUpperCase(); if (!n || seenI[n]) return; seenI[n] = 1;
      var m = clean_(x.mob, 15).replace(/\D/g, ''); if (m.length === 12 && m.slice(0, 2) === '91') m = m.slice(2);
      if (m && !/^[6-9]\d{9}$/.test(m)) throw new Error(n + ': मोबाईल नंबर 10 अंकी हवा');
      il.push({ n: n, mob: m, on: x.on === 0 || x.on === false ? 0 : 1, was: (Array.isArray(x.was) ? x.was : []).map(function (w) { return clean_(w, 80).toUpperCase(); }).filter(function (w) { return w && w !== n; }).slice(-5) });
      if (x.mr !== undefined) mrIn[n] = clean_(x.mr, 100);
    });
    I[pp] = il; putSet_('ios', I);
    var M2 = mobs_(); il.forEach(function (x) { if (x.mob) M2[pp + '|' + x.n] = x.mob; }); props_().setProperty('IO_MOB', JSON.stringify(M2));
    var R2 = mrs_(); Object.keys(mrIn).forEach(function (n) { if (mrIn[n]) R2[pp + '|' + n] = mrIn[n]; else delete R2[pp + '|' + n]; }); props_().setProperty('IO_MR', JSON.stringify(R2));
    log_(who, pp, '', 'सेटिंग्ज', 'IO यादी बदलली', il.length + ' IO');
    if (psOwn) { var fI = {}, fM = {}, fR = {}; fI[pp] = il; Object.keys(M2).forEach(function (k) { if (k.split('|')[0] === pp) fM[k] = M2[k]; }); Object.keys(R2).forEach(function (k) { if (k.split('|')[0] === pp) fR[k] = R2[k]; }); return { ios: fI, mob: fM, iomr: fR }; }
    return { ios: I, mob: M2, iomr: R2 };
  }
  if (action === 'reasons') {
    var list = [], seenR = {};
    (p.list || []).forEach(function (x) { x = clean_(x, 120); if (x && x !== CC_REASON && !seenR[x]) { seenR[x] = 1; list.push(x); } });
    if (!list.length) throw new Error('किमान एक कारण हवे');
    putSet_('reasons', list);
    log_(who, '', '', 'कारण यादी', 'प्रलंबित कारणांची यादी बदलली', list.length + ' कारणे');
    return { reasons: list };
  }
  if (action === 'cfg') {
    var key = String(p.key || ''), v = p.val, out;
    function strs(a, n) { var seen = {}, r = []; (Array.isArray(a) ? a : []).forEach(function (x) { x = clean_(x, n); if (x && !seen[x]) { seen[x] = 1; r.push(x); } }); return r; }
    if (key === 'places') {
      var pp2 = clean_(p.ps).toUpperCase(); if (PS_LIST.indexOf(pp2) < 0) throw new Error('पो.स्टे. निवडा');
      out = cfg_('places', {}); out[pp2] = strs(v, 120);
    } else if (key === 'hok') { /* माहिती तपासणी: "बरोबर आहे" म्हणून वगळलेले गुन्हे */
      out = {}; ['type', 'head'].forEach(function (ck) { var l = (v && Array.isArray(v[ck]) ? v[ck] : []).map(function (x) { return clean_(x, 40); }).filter(String); out[ck] = l.slice(-3000); });
    } else if (key === 'kalams') { out = strs(v, 120); if (!out.length) throw new Error('किमान एक कलम हवे'); }
    else if (key === 'subs') {
      out = {}; Object.keys(v || {}).forEach(function (h) { var hh = clean_(h, 80).toUpperCase(), l = strs(v[h], 60); if (hh && l.length) out[hh] = l; });
    } else if (key === 'letters') {
      out = cfg_('letters', {}); var lk = String(p.which || '');
      if (!LETTER_DEF[lk]) throw new Error('पत्र निवडा');
      var nl = {}; ['title', 'head', 'ref', 'to', 'subject', 'body', 'signName', 'signPost', 'signPlace', 'cc'].forEach(function (f) { nl[f] = String((v || {})[f] == null ? '' : v[f]).slice(0, f === 'body' ? 6000 : 600); });
      nl.sign = String((v || {}).sign || '');
      if (nl.sign && (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/.test(nl.sign) || nl.sign.length > 300000)) throw new Error('सहीचे चित्र PNG / JPG हवे (लहान आकार)');
      out[lk] = nl;
    } else if (key === 'hsec') {
      out = {}; Object.keys(v || {}).forEach(function (h) { var hh = clean_(h, 80).toUpperCase(), x = v[h] || []; if (hh) out[hh] = [clean_(x[0], 30), clean_(x[1], 30)]; });
    } else if (key === 'krules') {
      out = (Array.isArray(v) ? v : []).slice(0, 600).map(function (r) { r = r || {}; var t = String(r.t || ''); return { k: clean_(r.k, 200), h: clean_(r.h, 80).toUpperCase(), t: TYPES.indexOf(t) >= 0 && t !== 'AD' ? t : '' }; }).filter(function (r) { return r.k && r.h; });
    } else if (key === 'nkl') {
      out = { r: strs((v || {}).r, 60), ct: strs((v || {}).ct, 60) }; if (!out.r.length || !out.ct.length) throw new Error('दोन्ही याद्यांत किमान एक पर्याय हवा');
    } else if (key === 'adr') {
      out = strs(v, 150); if (!out.length) throw new Error('किमान एक कारण हवे');
    } else if (key === 'rankw') {
      out = {}; Object.keys(RANKW_DEF).forEach(function (k) { var n = Number((v || {})[k]); out[k] = n >= 0 && n <= 100 ? n : RANKW_DEF[k]; });
    } else if (key === 'ughad') {
      var ACTS_OK = { PROH: 1, GAMB: 1, MPA: 1, MVA: 1, ARMS: 1, NDPS: 1, POCSO: 1, ELEC: 1, ATROC: 1, BNS: 1, IPC: 1 };
      out = (Array.isArray(v) ? v : []).slice(0, 80).map(function (x) {
        x = x || {}; var k = clean_(x.k, 40), i = k.indexOf(':'), act = (i < 0 ? k : k.slice(0, i)).toUpperCase(), sec = i < 0 ? '' : k.slice(i + 1).trim();
        var n = function (z, mx) { z = Math.round(Number(z)); return z >= 0 && z <= mx ? z : 0; };
        return ACTS_OK[act] ? { k: act + (sec ? ':' + sec : ''), acc: Math.max(1, n(x.acc, 99)), arr: n(x.arr, 99), ntc: n(x.ntc, 99) } : null;
      }).filter(Boolean);
    } else throw new Error('चुकीची सेटिंग');
    putSet_(key, out);
    log_(who, p.ps || '', '', 'सेटिंग्ज', key + ' बदलले', '');
    var res = {}; res[key] = key === 'letters' ? letters_() : out;
    if (psOwn) { var fo = {}; fo[who.ps] = out[who.ps] || []; res[key] = fo; }
    return { cfg: res };
  }
  if (action === 'adc') {
    var al = [], seenA = {};
    (p.list || []).forEach(function (x) { x = clean_(x, 80); if (x && !seenA[x]) { seenA[x] = 1; al.push(x); } });
    if (!al.length) throw new Error('किमान एक कारण हवे');
    putSet_('adc', al);
    log_(who, '', '', 'मर्ग कारण यादी', 'मृत्यूच्या कारणांची यादी बदलली', al.length + ' कारणे');
    return { adc: al };
  }
  var U2 = users_(), id = clean_(p.id, 30).toUpperCase();
  function userFields(u) {
    var role = clean_(p.role).toUpperCase(); if (!ROLE[role]) throw new Error('भूमिका निवडा');
    var name = clean_(p.name, 60); if (!name) throw new Error('नाव लिहा');
    var ps = ROLE[role].all ? '' : clean_(p.ps).toUpperCase();
    if (!ROLE[role].all && PS_LIST.indexOf(ps) < 0) throw new Error('पो.स्टे. निवडा');
    var mob = clean_(p.mob, 15).replace(/\D/g, ''); if (mob.length === 12 && mob.slice(0, 2) === '91') mob = mob.slice(2);
    if (mob && !/^[6-9]\d{9}$/.test(mob)) throw new Error('मोबाईल नंबर 10 अंकी हवा');
    if (u.role === 'SDPO' && role !== 'SDPO' && id === who.id) throw new Error('स्वतःची मुख्य प्रशासक भूमिका काढता येत नाही');
    if (u.role && u.role !== role) u.v = (u.v || 0) + 1;
    u.name = name; u.role = role; u.ps = ps; u.post = clean_(p.post, 60); u.mob = mob;
  }
  if (action === 'useradd') {
    if (!/^[A-Z0-9_-]{3,20}$/.test(id)) throw new Error('यूजर आयडी 3-20 अक्षरी, फक्त A-Z, 0-9, - किंवा _ (उदा. BELA-2)');
    if (U2[id]) throw new Error('हा यूजर आयडी आधीच आहे');
    var nu = { on: 1 }; userFields(nu);
    nu.init = randPw_(); setPw_(nu, nu.init); U2[id] = nu; saveUsers_(U2);
    log_(who, nu.ps, '', 'नवीन यूजर', nu.name + ' (' + id + ')', ROLE[nu.role].l);
    return { users: usersPub_() };
  }
  if (!U2[id]) throw new Error('यूजर सापडला नाही');
  if (action === 'useredit') {
    var before = JSON.stringify([U2[id].name, U2[id].role, U2[id].ps, U2[id].post, U2[id].mob]);
    userFields(U2[id]); saveUsers_(U2);
    log_(who, U2[id].ps, '', 'यूजर बदल', U2[id].name + ' (' + id + ')', before + ' → ' + JSON.stringify([U2[id].name, U2[id].role, U2[id].ps, U2[id].post, U2[id].mob]));
    return { users: usersPub_() };
  }
  if (action === 'userreset') {
    U2[id].init = randPw_(); setPw_(U2[id], U2[id].init); U2[id].dk = (U2[id].dk || 0) + 1; saveUsers_(U2);
    log_(who, U2[id].ps, '', 'पासवर्ड रीसेट', U2[id].name + ' (' + id + ')', '');
    return { users: usersPub_() };
  }
  if (action === 'userkick') { // v10.3: या यूजरला सर्व फोन / संगणकांवरून लॉगआउट (हरवलेला फोन)
    U2[id].v = (U2[id].v || 0) + 1; U2[id].dk = (U2[id].dk || 0) + 1; saveUsers_(U2);
    log_(who, U2[id].ps, '', 'सर्व ठिकाणांहून लॉगआउट', U2[id].name + ' (' + id + ')', '');
    secLog_(id, 'KICK', 'by ' + who.id);
    return { users: usersPub_(), self: id === who.id };
  }
  if (action === 'useron') {
    var on = !!p.on;
    if (!on && id === who.id) throw new Error('स्वतःला बंद करता येत नाही');
    U2[id].on = on ? 1 : 0; if (!on) U2[id].v = (U2[id].v || 0) + 1;
    saveUsers_(U2);
    log_(who, U2[id].ps, '', on ? 'यूजर चालू' : 'यूजर बंद', U2[id].name + ' (' + id + ')', '');
    return { users: usersPub_() };
  }
  throw new Error('चुकीची क्रिया');
}

var SETTING_ACTS = ['mypw', 'my2fa', 'iomob', 'translit', 'backup', 'brand', 'heads', 'bhag', 'ios', 'reasons', 'adc', 'cfg', 'docpdf', 'ltdoc', 'ltdocnew', 'useradd', 'useredit', 'userreset', 'useron', 'userkick'];
/** सर्व बदल इथून: action = save | bulk | same | reason | cs | cc | close | fixclose | reopen | delete | delok | delno | delcancel | restore (+ सेटिंग्ज) */
function act(t, action, p) {
  var who = auth_(t); p = p || {};
  if (action === 'audit') { // v10.7: Excel / PDF डाउनलोड व छपाईची नोंद (सर्व यूजर, फक्त-पाहणारेही)
    var nm = clean_(p.name, 120), kd = p.kind === 'print' ? 'PRINT' : 'EXPORT', sz = Math.max(0, Number(p.size) || 0), nt = secNight_();
    secLog_(who.id, kd, nm + (sz ? ' • ' + Math.round(sz / 1024) + ' KB' : '') + (nt ? ' • रात्री' : ''));
    if (nt && sz > 200 * 1024) secLog_(who.id, 'EXPNIGHT', 'रात्री मोठा डाउनलोड: ' + nm + ' • ' + Math.round(sz / 1024) + ' KB');
    secCount_(who.id, 'exp', 15, 'EXPSPREE', 'Excel / PDF डाउनलोड / छपाई');
    return { ok: 1 };
  }
  if (SETTING_ACTS.indexOf(action) >= 0) {
    var l0 = LockService.getScriptLock(); l0.waitLock(20000);
    try { return settingAct_(who, action, p); } finally { l0.releaseLock(); }
  }
  if (!who.w) throw new Error('तुम्हाला फक्त पाहण्याचा अधिकार आहे');
  if (who.init) throw new Error('आधी तुमचा पासवर्ड बदला (वर 👤 → 🔑 पासवर्ड बदला)');
  if (action === 'firocr') return firOcr_(who, p);
  if (action === 'bulk') return bulk_(who, p);
  if (action === 'firsave') return firSave_(who, p);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = casesSheet_(), rows = readAll_(), idx = -1, o;
    if (p.id) {
      for (var i = 0; i < rows.length; i++) if (String(rows[i][0]) === String(p.id)) { idx = i; break; }
      if (idx < 0) throw new Error('हा गुन्हा सापडला नाही. रिफ्रेश करा.');
      o = toObj_(rows[idx]);
      if (!who.all && o.ps !== who.ps) throw new Error('हा गुन्हा तुमच्या पो.स्टे.चा नाही');
      if (String(p.updated || '') !== String(o.updated || '')) throw new Error('हा गुन्हा आत्ताच दुसऱ्या कोणी बदलला आहे. 🔄 रिफ्रेश करून पुन्हा करा.');
    } else if (action !== 'save') throw new Error('गुन्हा निवडा');
    var before9 = idx >= 0 ? rows[idx].slice() : null;

    var detail = '', what = action, more = [];
    function findIdx(id) { for (var k = 0; k < rows.length; k++) if (String(rows[k][0]) === String(id)) return k; return -1; }
    if (action === 'save') {
      var c = p.c || {}, isNew = idx < 0, before = isNew ? null : JSON.parse(JSON.stringify(o));
      if (isNew) o = { id: 'N' + new Date().getTime().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(), status: 'IO', created: who.all && (String(c.src) === 'recon' || String(c.src) === 'old') ? today_() + (String(c.src) === 'old' ? ' (Excel जुनी यादी: मंजुरी)' : ' (Excel ताळमेळ)') : now_(), deleted: '' }; // ताळमेळमधून / मंजुरीने PL मध्ये घेतलेला जुना गुन्हा: जुन्या यादीचा भाग, नवीन नोंद म्हणून मोजला जात नाही
      var ps = !who.all ? who.ps : clean_(c.ps).toUpperCase();
      if (PS_LIST.indexOf(ps) < 0) throw new Error('पो.स्टे. निवडा');
      var type = clean_(c.type);
      if (TYPES.indexOf(type) < 0) throw new Error('प्रकार निवडा');
      var year = Number(c.year), crno = Number(c.crno);
      if (!(year >= 1990 && year <= Number(today_().slice(0, 4)))) throw new Error('सन बरोबर भरा');
      if (!(crno >= 1 && crno <= 99999 && Math.floor(crno) === crno)) throw new Error('अप. क्र. बरोबर भरा');
      var nw = {
        ps: ps, type: type, year: year, crno: crno, kalam: clean_(c.kalam), date: needDate_(c.date, 'दाखल तारीख'),
        place: clean_(c.place), io: clean_(c.io, 80).toUpperCase(), acc: clean_(c.acc, 40), head: clean_(c.head, 80),
        reason: clean_(c.reason, 150), remark: clean_(c.remark, 500),
        ipc: type === 'IPC-BNS' ? clean_(c.ipc, 60) : '', bns: type === 'IPC-BNS' ? clean_(c.bns, 60) : '',
        bhag: type !== 'AD' && BHAG_OV.indexOf(String(c.bhag)) >= 0 ? String(c.bhag) : '',
        sub: type !== 'AD' ? clean_(c.sub, 60) : ''
      };
      if (isNew && /^https:\/\/(drive|docs)\.google\.com\//.test(String(c.doc || ''))) nw.doc = clean_(c.doc, 300);
      if (c.nd !== undefined && c.nd !== null) nw.nd = ndClean_(c.nd);
      if (type !== 'AD') { var nh = normHead_(type, nw.head, nw.kalam); nw.head = nh.head; nw.type = nh.type; }
      if (isNew) {
        if (!nw.kalam) throw new Error('कलम भरा');
        /* v10.28: Noting माहितीची सक्ती काढली (ॲपमधील Noting फॉर्म काढला). var ndm = ndNeedMsg_(nw, c.src); if (ndm) throw new Error(ndm); */
        if (!nw.place) throw new Error('घटनास्थळ भरा');
        if (type === 'AD' && !nw.acc) throw new Error('लिंग भरा');
        var sl = type !== 'AD' ? cfg_('subs', SUBS_DEF)[nw.head] : null;
        if (sl && sl.length && !nw.sub && !c.wiz) throw new Error('उप-शीर्ष निवडा');
        o.by = whoName_(who); o.src = SRC.indexOf(String(c.src)) >= 0 ? String(c.src) : 'manual';
      }
      if (c.orig !== undefined) {
        nw.orig = '';
        var og = clean_(c.orig, 40);
        if (og && nw.type !== 'AD') {
          var oi = findIdx(og), oo = oi >= 0 ? toObj_(rows[oi]) : null;
          if (!oo || String(oo.deleted) === '1' || oo.type === 'AD' || oo.ps !== ps || oi === idx) throw new Error('मूळ गुन्हा (extra FIR साठी) सापडला नाही');
          if (oo.orig) throw new Error('निवडलेला मूळ गुन्हा स्वतःच extra FIR आहे; त्याचा मूळ गुन्हा निवडा');
          nw.orig = oo.id;
        }
      }
      var adIdx = -1;
      if (isNew && c.fromAd) {
        adIdx = findIdx(clean_(c.fromAd, 40));
        var ad0 = adIdx >= 0 ? toObj_(rows[adIdx]) : null;
        if (!ad0 || ad0.type !== 'AD' || String(ad0.deleted) === '1' || ad0.ps !== ps) throw new Error('मर्ग सापडला नाही');
        if (ad0.status === 'CLOSED') throw new Error('या मर्गचा आधीच निपटारा झाला आहे');
        if (nw.type === 'AD') throw new Error('मर्गचे रूपांतर गुन्ह्यातच करता येते');
        o.src = 'ad';
      }
      if (Number(nw.date.slice(0, 4)) !== year) throw new Error('दाखल तारखेचे वर्ष व सन जुळत नाहीत');
      var drId = isNew && c.draft ? clean_(c.draft, 40) : ''; if (drId && !ntDrOk_(drId, ps)) drId = ''; // SDPO ने Excel वरून जोडलेला अर्धवट गुन्हा
      if (isNew && !who.all && !c.fromAd && !drId && !(c.closeNow && typeof c.closeNow === 'object') && nw.date < oldCut_()) throw new Error('जुना गुन्हा (दाखल ' + nw.date + ') थेट जोडता येत नाही. तो SDPO मंजुरीसाठी "मंजुरी बाकी" मधून जातो.');
      if (!nw.io) throw new Error('तपास अधिकारी (IO) भरा');
      if (!nw.head) throw new Error(type === 'AD' ? 'मृत्यूचे कारण भरा' : 'प्रधान शीर्ष (Head) भरा');
      var cNow = isNew && !c.fromAd && c.closeNow && typeof c.closeNow === 'object' ? c.closeNow : null;
      if (!nw.reason && !cNow) throw new Error('प्रलंबित कारण निवडा');
      var newKey = dupKey_(nw);
      if (isNew || newKey !== dupKey_(o)) {
        for (var j = 0; j < rows.length; j++) {
          var r = toObj_(rows[j]);
          if (j !== idx && String(r.deleted) !== '1' && dupKey_(r) === newKey)
            throw new Error('हा गुन्हा आधीच यादीत आहे: ' + label_(r) + (r.status === 'CLOSED' ? ' (निपटारा झाला)' : ''));
        }
      }
      if (isNew && nw.reason === CC_REASON && !cNow) { o.status = 'CC'; o.csDate = c.csDate && isDate_(c.csDate) ? c.csDate : ''; }
      if (!isNew && o.status === 'IO' && nw.reason === CC_REASON) throw new Error('दोषारोपपत्र गेले असल्यास "दोषारोपपत्र दाखल" बटण वापरा');
      if (!isNew && o.status === 'CC') nw.reason = CC_REASON;
      if (!isNew && !who.admin) {
        var lkF = Object.keys(LOCK_F).filter(function (f) { return nw[f] !== undefined && String(nw[f]) !== String(before[f] === undefined ? '' : before[f]); });
        if (lkF.length) { var lkM = lastClosed_(); if (lkM && String(before.date || '').slice(0, 7) <= lkM) throw new Error('हा गुन्हा बंद झालेल्या महिन्यातील आहे (' + lkM + ' पर्यंतचे महिने बंद). ' + lkF.map(function (f) { return LOCK_F[f]; }).join(', ') + ' बदलण्यासाठी SDPO कार्यालयाला सांगा.'); }
      }
      if (!isNew) detail = COLS.filter(function (cn) { return nw[cn] !== undefined && cn !== 'nd' && String(nw[cn]) !== String(before[cn] === undefined ? '' : before[cn]); })
        .map(function (cn) { return cn + ': ' + (before[cn] === undefined ? '' : before[cn]) + ' → ' + nw[cn]; }).join(' | ');
      if (!isNew && nw.nd !== undefined && String(nw.nd) !== String(before.nd || '')) detail = (detail ? detail + ' | ' : '') + 'Noting माहिती';
      for (var key in nw) o[key] = nw[key];
      what = isNew ? 'नवीन' : 'बदल';
      if (cNow) {
        if (type !== 'AD' && clean_(cNow.accCount, 5) === '') throw new Error('आरोपी संख्या भरा');
        if (type !== 'AD' && !clean_(cNow.closeNo, 40)) throw new Error('CC / Final क्र. भरा');
        closeFields_(o, cNow, true);
        if (o.closeDate < String(o.date).slice(0, 10)) throw new Error('निपटारा दिनांक दाखल दिनांकाआधीचा');
        if (o.closeDate > today_()) throw new Error('निपटारा दिनांक भविष्यातील आहे');
        if (o.closeCode === 'CC') { o.csDate = isDate_(String(cNow.csDate || '')) && cNow.csDate <= o.closeDate ? cNow.csDate : o.closeDate; o.reason = CC_REASON; }
        o.status = 'CLOSED'; o.src = 'missed'; detail = (type === 'AD' ? 'सुटलेला मर्ग: ' : 'सुटलेला गुन्हा: ') + closeTxt_(o);
      }
      if (adIdx >= 0) {
        var ad = toObj_(rows[adIdx]);
        o.adLink = ad.id; ad.adLink = o.id; ad.status = 'CLOSED'; ad.closeType = AD_CONV; ad.closeCode = ''; ad.accCount = '';
        ad.closeNo = 'अप. क्र. ' + o.crno + '/' + o.year; ad.closeDate = o.date < ad.date ? ad.date : o.date;
        more.push({ idx: adIdx, o: ad, what: 'निपटारा', detail: AD_CONV + ': अप. क्र. ' + o.crno + '/' + o.year });
        detail = 'मर्ग ' + ad.crno + '/' + ad.year + ' वरून';
      }
      if (!isNew && !detail) return { ok: true, row: toRow_(o), msg: 'काहीच बदल नाही' };
    } else if (action === 'same') {
      if (o.status !== 'IO' || String(o.deleted) === '1') throw new Error('फक्त IO कडील प्रलंबित गुन्ह्यासाठी');
      what = 'कारण तसेच'; detail = o.reason;
    } else if (action === 'reason') {
      if (o.status !== 'IO' || String(o.deleted) === '1') throw new Error('फक्त IO कडील प्रलंबित गुन्ह्याचे कारण बदलता येते');
      var nr = clean_(p.reason, 150); if (!nr) throw new Error('प्रलंबित कारण निवडा / लिहा');
      if (nr === CC_REASON) throw new Error('दोषारोपपत्र गेले असल्यास "दोषारोपपत्र दाखल" बटण वापरा');
      detail = o.reason + ' → ' + nr; o.reason = nr;
      if (p.remark !== undefined) o.remark = clean_(p.remark, 500);
      what = 'कारण बदल';
    } else if (action === 'cs') {
      if (o.status !== 'IO' || o.type === 'AD') throw new Error('हा गुन्हा IO कडे प्रलंबित नाही');
      o.csDate = needDate_(p.csDate, 'दोषारोपपत्र दिनांक'); if (isDate_(String(o.date || '').slice(0, 10)) && o.csDate < String(o.date).slice(0, 10)) throw new Error('दोषारोपपत्र दिनांक दाखल दिनांकाआधीचा आहे (दाखल ' + String(o.date).slice(0, 10) + ')'); o.status = 'CC'; o.reason = CC_REASON;
      what = 'दोषारोपपत्र दाखल'; detail = 'दि. ' + o.csDate;
    } else if (action === 'cc') {
      if (o.status !== 'CC') throw new Error('हा गुन्हा CC क्र. साठी प्रलंबित नाही');
      o.ccNo = clean_(p.ccNo, 40); if (!o.ccNo) throw new Error('CC क्र. भरा');
      o.ccDate = needDate_(p.ccDate, 'CC दिनांक'); ccDateOk_(o); o.accCount = accCount_(p.accCount, true);
      o.status = 'CLOSED'; o.closeCode = 'CC'; o.closeType = CODES.CC; o.closeNo = o.ccNo; o.closeDate = o.ccDate;
      what = 'CC मिळाला'; detail = 'CC ' + o.ccNo + ' दि. ' + o.ccDate + ' • आरोपी ' + o.accCount;
      if (p.withExtra) closeExtras_(o, rows, more);
    } else if (action === 'close') {
      if (o.status === 'CLOSED') throw new Error('या गुन्ह्याचा आधीच निपटारा झाला आहे');
      closeFields_(o, p, false);
      o.status = 'CLOSED';
      if (p.note) o.remark = clean_((o.remark ? o.remark + ' | ' : '') + clean_(p.note, 300), 500);
      what = 'निपटारा'; detail = closeTxt_(o) + (p.note ? ' (' + clean_(p.note, 300) + ')' : '');
      if (p.withExtra) closeExtras_(o, rows, more);
    } else if (action === 'fixclose') {
      if (o.status !== 'CLOSED' || String(o.deleted) === '1') throw new Error('या गुन्ह्याचा निपटारा झालेला नाही');
      var old = closeTxt_(o);
      if (!who.admin) { var lkC = lastClosed_(); if (lkC && String(o.closeDate || '').slice(0, 7) <= lkC) throw new Error('हा निपटारा बंद झालेल्या महिन्यातील आहे (' + lkC + ' पर्यंतचे महिने बंद). दुरुस्तीसाठी SDPO कार्यालयाला सांगा.'); }
      closeFields_(o, p, true);
      if (closeTxt_(o) === old) return { ok: true, row: toRow_(o), msg: 'काहीच बदल नाही' };
      what = 'निपटारा दुरुस्ती'; detail = old + ' → ' + closeTxt_(o);
    } else if (action === 'nikal') {
      if (o.status !== 'CLOSED' || String(o.deleted) === '1' || o.type === 'AD') throw new Error('निकाल फक्त निपटारा झालेल्या गुन्ह्यासाठी');
      var nk0 = o.nikal || '', nk = p.nikal;
      if (nk) {
        nk = { r: clean_(nk.r, 60), ct: clean_(nk.ct, 60), cn: clean_(nk.cn, 20), d: needDate_(nk.d, 'निकाल दिनांक'), n: clean_(nk.n, 300) };
        if (!nk.r) throw new Error('निकाल निवडा'); if (!nk.ct) throw new Error('न्यायालय प्रकार निवडा');
        if (nk.d < String(o.date).slice(0, 10)) throw new Error('निकाल दिनांक दाखल दिनांकाआधीचा');
        if (isDate_(String(o.closeDate || '').slice(0, 10)) && nk.d < String(o.closeDate).slice(0, 10)) throw new Error('निकाल दिनांक निपटारा दिनांकाआधीचा आहे (निपटारा ' + String(o.closeDate).slice(0, 10) + '). निपटारा दिनांक चुकीचा असल्यास आधी "निपटारा दुरुस्ती" करा.');
        o.nikal = JSON.stringify(nk); what = nk0 ? 'निकाल दुरुस्ती' : 'निकाल';
        detail = nk.r + ' • ' + nk.ct + (nk.cn ? ' क्र. ' + nk.cn : '') + ' • दि. ' + nk.d + (nk.n ? ' • ' + nk.n : '');
      } else { if (!nk0) throw new Error('निकाल भरलेला नाही'); o.nikal = ''; what = 'निकाल काढला'; detail = nk0; }
    } else if (action === 'nd') {
      if (String(o.deleted) === '1') throw new Error('हटवलेला गुन्हा');
      var nd0 = String(o.nd || ''), nd1 = p.nd ? ndClean_(p.nd) : '';
      if (nd0 === nd1) return { ok: true, row: toRow_(o), msg: 'काहीच बदल नाही' };
      var bad9 = nd1 ? ndCheck_(o, nd1) : [];
      if (bad9.length && !p.force) throw new Error('तपासा: ' + bad9.join('; ') + '. बरोबर असेल तर पुन्हा "तरीही जतन करा" दाबा.');
      o.nd = nd1; what = 'Noting माहिती'; detail = nd1 ? ndTxt_(nd1) : 'काढली';
      if (bad9.length) detail += ' • विसंगती मान्य: ' + bad9.join('; ').slice(0, 200);
      try { // बंद महिन्याच्या गुन्ह्यातील बदल SDPO ला कळवा
        var dm9 = String(o.date).slice(0, 7), cm9 = ntRead_('NMON', NT_MON).filter(function (r) { return r[0] === dm9 && r[1] === 'closed'; })[0];
        if (cm9 && JSON.stringify(nd0 ? JSON.parse(nd0).ev || [] : []) !== JSON.stringify(nd1 ? JSON.parse(nd1).ev || [] : []) || (cm9 && String(nd0 ? (JSON.parse(nd0).rec || '') : '') !== String(nd1 ? (JSON.parse(nd1).rec || '') : ''))) {
          ntUpsert_('NFU', NT_FU, function (r) { return r[0]; }, [{ id: 'C' + o.id + '|' + stamp9_(), ps: o.ps, ym: dm9, kind: 'closedchg', note: label_(o) + ': ' + detail.slice(0, 180), by: whoName_(who), at: now_(), done: '' }]);
        }
      } catch (e9) { }
    } else if (action === 'adlink') {
      if (o.type !== 'AD' || String(o.deleted) === '1') throw new Error('मर्ग निवडा');
      if (o.adLink) throw new Error('हा मर्ग आधीच गुन्ह्याशी जोडलेला आहे');
      var fIdx = findIdx(clean_(p.fir, 40)), f = fIdx >= 0 ? toObj_(rows[fIdx]) : null;
      if (!f || f.type === 'AD' || String(f.deleted) === '1' || f.ps !== o.ps) throw new Error('गुन्हा सापडला नाही (त्याच पो.स्टे.चा हवा)');
      if (f.adLink) throw new Error('हा गुन्हा आधीच दुसऱ्या मर्गशी जोडलेला आहे');
      if (String(f.date).slice(0, 10) < String(o.date).slice(0, 10)) throw new Error('गुन्हा मर्गच्या आधी दाखल आहे');
      var was = o.status === 'CLOSED' ? closeTxt_(o) : o.status;
      o.adLink = f.id; f.adLink = o.id; o.status = 'CLOSED'; o.closeType = AD_CONV; o.closeCode = ''; o.accCount = '';
      o.closeNo = 'अप. क्र. ' + f.crno + '/' + f.year; if (!o.closeDate) o.closeDate = f.date < o.date ? o.date : f.date;
      what = 'मर्ग-गुन्हा जोडणी'; detail = AD_CONV + ': अप. क्र. ' + f.crno + '/' + f.year + ' (आधी: ' + was + ')';
      more.push({ idx: fIdx, o: f, what: 'मर्ग-गुन्हा जोडणी', detail: 'मर्ग ' + o.crno + '/' + o.year + ' वरून' });
    } else if (action === 'reopen') {
      if (o.status === 'IO') throw new Error('हा गुन्हा आधीच IO कडे आहे');
      if (o.status === 'CLOSED' && !who.admin && !(String(o.updated || '').slice(0, 10) === today_() && String(o.updatedBy || '') === whoName_(who))) throw new Error('निपटारा झालेला गुन्हा पुन्हा उघडण्यासाठी SDPO मंजुरी लागते. गुन्हा उघडून "पुन्हा उघडा" मधून कारणासह विनंती पाठवा.');
      var to = p.to === 'CC' && o.type !== 'AD' && o.csDate ? 'CC' : 'IO';
      detail = o.status + ' → ' + to + (o.closeType ? ' (आधी: ' + closeTxt_(o) + ')' : '') + (o.nikal ? ' (निकाल काढला: ' + String(o.nikal).slice(0, 200) + ')' : '') + (p.why ? ' • कारण: ' + clean_(p.why, 200) : '');
      o.status = to; o.closeType = ''; o.closeDate = ''; o.closeCode = ''; o.closeNo = ''; o.accCount = '';
      if (to === 'IO') { o.reason = OPEN_REASON; o.csDate = ''; } else { o.reason = CC_REASON; }
      o.ccNo = ''; o.ccDate = ''; o.nikal = '';
      what = 'पुन्हा उघडला';
    } else if (action === 'delete') {
      if (String(o.deleted) === '1') throw new Error('आधीच हटवलेला आहे');
      secCount_(who.id, 'del', 10, 'DELSPREE', 'गुन्हे हटवणे / हटवण्याची विनंती'); // v10.7
      var kind = clean_(p.kind, 40), note = clean_(p.reason, 200);
      if (!who.admin) {
        if (DEL_KINDS.indexOf(kind) < 0) throw new Error('हटवण्याचे कारण निवडा (दुहेरी नोंद / चुकीची नोंद)');
        if (o.delReq) throw new Error('या गुन्ह्यासाठी हटवण्याची विनंती आधीच पाठवली आहे');
        o.delReq = JSON.stringify({ k: kind, n: note, by: whoName_(who), t: now_() });
        what = 'हटवण्याची विनंती'; detail = kind + (note ? ': ' + note : '');
      } else {
        o.delReason = clean_(kind + (kind && note ? ': ' : '') + note, 200); if (!o.delReason) throw new Error('हटवण्याचे कारण लिहा');
        o.deleted = '1'; o.delReq = ''; what = 'हटवला'; detail = o.delReason;
      }
    } else if (action === 'delok' || action === 'delno') {
      adminOnly_(who);
      var rq; try { rq = JSON.parse(o.delReq || ''); } catch (e) { rq = null; }
      if (!rq) throw new Error('या गुन्ह्यासाठी हटवण्याची विनंती नाही');
      o.delReq = '';
      if (action === 'delok') { o.deleted = '1'; o.delReason = clean_(rq.k + (rq.n ? ': ' + rq.n : '') + ' (विनंती: ' + rq.by + ')', 200); what = 'हटवला'; detail = o.delReason; }
      else { what = 'विनंती नाकारली'; detail = rq.k + (p.reason ? ' • ' + clean_(p.reason, 200) : ''); }
    } else if (action === 'delcancel') {
      if (!o.delReq) throw new Error('या गुन्ह्यासाठी हटवण्याची विनंती नाही');
      o.delReq = ''; what = 'विनंती मागे घेतली';
    } else if (action === 'restore') {
      adminOnly_(who);
      o.deleted = ''; what = 'परत आणला'; detail = o.delReason; o.delReason = '';
    } else if (action === 'undo') {
      adminOnly_(who);
      var U9 = undoGet_(o.id);
      if (!U9 || U9.a !== String(o.updated)) throw new Error('या गुन्ह्याचा शेवटचा बदल परत आणता येत नाही (त्यानंतर दुसरा बदल झाला आहे, किंवा जुनी स्थिती साठवलेली नाही)');
      COLS.forEach(function (c, i) { o[c] = U9.r[i] === undefined ? '' : U9.r[i]; });
      what = 'बदल परत आणला'; detail = U9.w + ' (' + U9.b + ', ' + U9.a + ')';
    } else throw new Error('चुकीची क्रिया');

    o.updated = now_(); o.updatedBy = whoName_(who);
    var row = toRow_(o);
    if (idx < 0) { sh.appendRow(row); rows.push(row); } else { sh.getRange(idx + 2, 1, 1, COLS.length).setValues([row]); rows[idx] = row; }
    var outRows = [], outLogs = [];
    more.forEach(function (m) {
      m.o.updated = o.updated; m.o.updatedBy = o.updatedBy;
      var r2 = toRow_(m.o); sh.getRange(m.idx + 2, 1, 1, COLS.length).setValues([r2]); rows[m.idx] = r2; outRows.push(r2);
    });
    cPut_('rows', rows);
    var lg = log_(who, o.ps, o.id, what, label_(o), detail);
    if (before9 && !more.length && action !== 'undo') undoPut_(o.id, o.updated, whoName_(who), what, before9); else undoPut_(o.id, '', '', '', []);
    if (drId) { try { ntUpsert_('NDR', NT_DR, function (r) { return r[0]; }, [{ id: drId, state: 'done' }]); } catch (e) {} }
    more.forEach(function (m) { outLogs.push(log_(who, m.o.ps, m.o.id, m.what, label_(m.o), m.detail)); });
    return { ok: true, row: row, log: lg, rows: outRows, logs: outLogs };
  } finally { lock.releaseLock(); }
}

/**
 * एकाच वेळी अनेक गुन्हे: op = io (IO बदली) | reason (कारण बदल) | same (कारण तसेच) | cc (CC क्र.)
 * p.items = [{ id, updated, io / reason / ccNo, ccDate, accCount }]. एखादा गुन्हा चुकला तर बाकीचे जतन होतात.
 */
function bulk_(who, p) {
  var op = String(p.op || ''), items = (p.items || []).slice(0, 300);
  if (['io', 'reason', 'same', 'cc', 'close'].indexOf(op) < 0) throw new Error('चुकीची क्रिया');
  if (!items.length) throw new Error('गुन्हे निवडा');
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var sh = casesSheet_(), rows = readAll_(), pos = {}, out = [], logs = [], errs = [];
    rows.forEach(function (r, i) { pos[String(r[0])] = i; });
    items.forEach(function (it) {
      try {
        var i = pos[String(it.id)]; if (i == null) throw new Error('सापडला नाही');
        var o = toObj_(rows[i]), what = '', detail = '';
        if (!who.all && o.ps !== who.ps) throw new Error('तुमच्या पो.स्टे.चा नाही');
        if (String(o.deleted) === '1') throw new Error('हटवलेला');
        if (String(it.updated || '') !== String(o.updated || '')) throw new Error('आत्ताच दुसऱ्या कोणी बदलला');
        if (op === 'io') {
          var io = clean_(it.io, 80).toUpperCase(); if (!io) throw new Error('नवीन IO भरा');
          if (o.status === 'CLOSED') throw new Error('निपटारा झालेला');
          if (io === o.io) return; detail = o.io + ' → ' + io; o.io = io; what = 'IO बदल';
        } else if (op === 'reason' || op === 'same') {
          if (o.status !== 'IO') throw new Error('IO कडे प्रलंबित नाही');
          if (op === 'same') { what = 'कारण तसेच'; detail = o.reason; }
          else { var nr = clean_(it.reason, 150); if (!nr || nr === CC_REASON) throw new Error('कारण निवडा'); if (nr === o.reason) return; detail = o.reason + ' → ' + nr; o.reason = nr; what = 'कारण बदल'; }
        } else if (op === 'close') {
          if (o.status === 'CLOSED') throw new Error('आधीच निपटारा झाला');
          if (o.type === 'AD') throw new Error('मर्गसाठी नाही');
          if (!clean_(it.closeNo, 40)) throw new Error('CC / Final क्र. भरा');
          if (clean_(it.accCount, 5) === '') throw new Error('आरोपी संख्या भरा');
          closeFields_(o, it, true);
          if (o.closeDate < String(o.date).slice(0, 10)) throw new Error('निपटारा दिनांक दाखल दिनांकाआधीचा');
          if (o.closeCode === 'CC' && !o.csDate) o.csDate = o.closeDate;
          o.status = 'CLOSED'; what = o.closeCode === 'CC' ? 'CC मिळाला' : 'निपटारा'; detail = closeTxt_(o) + ' (निपटारा पडताळणी)';
        } else {
          if (o.status !== 'CC') throw new Error('CC क्र. साठी प्रलंबित नाही');
          o.ccNo = clean_(it.ccNo, 40); if (!o.ccNo) throw new Error('CC क्र. भरा');
          o.ccDate = needDate_(it.ccDate, 'CC दिनांक'); ccDateOk_(o); o.accCount = accCount_(it.accCount, true);
          o.status = 'CLOSED'; o.closeCode = 'CC'; o.closeType = CODES.CC; o.closeNo = o.ccNo; o.closeDate = o.ccDate;
          what = 'CC मिळाला'; detail = 'CC ' + o.ccNo + ' दि. ' + o.ccDate + ' • आरोपी ' + o.accCount + ' (एकत्र)';
        }
        o.updated = now_(); o.updatedBy = whoName_(who);
        var row = toRow_(o); sh.getRange(i + 2, 1, 1, COLS.length).setValues([row]); rows[i] = row; out.push(row);
        logs.push([o, what, detail]);
      } catch (e) { errs.push({ id: it.id, e: e.message }); }
    });
    cPut_('rows', rows);
    return { ok: true, rows: out, logs: logs.map(function (l) { return log_(who, l[0].ps, l[0].id, l[1], label_(l[0]), l[2]); }), errs: errs };
  } finally { lock.releaseLock(); }
}
/** Google Docs मधील नमुन्यावरून पत्रे (PDF). {नाव} सारखे शब्द बदलले जातात, {गुन्ह्यांची यादी} च्या जागी तक्ता. */
function docId_(u) { var m = /\/d\/([A-Za-z0-9_-]{20,})/.exec(String(u || '')) || /^([A-Za-z0-9_-]{25,})$/.exec(String(u || '').trim()); return m ? m[1] : ''; }
function docRep_(el, vars) {
  Object.keys(vars || {}).forEach(function (k) {
    var pat = '\\{' + k.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&') + '\\}', val = String(vars[k] == null ? '' : vars[k]).replace(/\\/g, '\\\\').replace(/\$/g, '\\$');
    try { el.replaceText(pat, val); } catch (e) { }
  });
}
function docPdf_(who, p) {
  var LD = cfg_('ltdoc', {}), kind = String(p.kind || ''), T = LD[kind];
  if (!T || !T.id) throw new Error('या पत्रासाठी Google Docs नमुना जोडलेला नाही (सेटिंग्ज → पत्र फॉरमॅट)');
  var items = (p.items || []).slice(0, 60); if (!items.length) throw new Error('पत्रासाठी माहिती नाही');
  var E = DocumentApp.ElementType, tmp = DriveApp.getFileById(T.id).makeCopy('तात्पुरते पत्र ' + now_());
  try {
    var doc = DocumentApp.openById(tmp.getId()), body = doc.getBody(), proto = [];
    for (var i = 0; i < body.getNumChildren(); i++) proto.push(body.getChild(i).copy());
    body.appendParagraph('');
    while (body.getNumChildren() > 1) body.getChild(0).removeFromParent();
    var keep = body.getChild(0);
    items.forEach(function (it, n) {
      if (n) body.appendPageBreak();
      proto.forEach(function (el) {
        var t = el.getType(), c = el.copy(), a;
        if (t === E.PARAGRAPH) a = body.appendParagraph(c); else if (t === E.TABLE) a = body.appendTable(c); else if (t === E.LIST_ITEM) a = body.appendListItem(c); else return;
        if (t === E.PARAGRAPH && a.getText().indexOf('{गुन्ह्यांची यादी}') >= 0 && it.rows && it.rows.length) {
          var tb = body.insertTable(body.getChildIndex(a), it.rows.map(function (r) { return r.map(function (x) { return String(x == null ? '' : x); }); }));
          tb.getRow(0).editAsText().setBold(true);
          a.replaceText('\\{गुन्ह्यांची यादी\\}', '');
        }
        docRep_(a, it.vars);
      });
    });
    if (body.getNumChildren() > 1) keep.removeFromParent();
    var h = doc.getHeader(), f = doc.getFooter(); if (h) docRep_(h, items[0].vars); if (f) docRep_(f, items[0].vars);
    doc.saveAndClose();
    var pdf = tmp.getAs('application/pdf');
    return { pdf: Utilities.base64Encode(pdf.getBytes()), name: String(p.name || T.name || 'पत्र').replace(/[\\\/:*?"<>|]/g, '_') + '.pdf' };
  } finally { tmp.setTrashed(true); }
}
/** Google Docs नमुने वापरण्यापूर्वी एकदा हे चालवा (परवानगीसाठी) */
function authorizeDocs() { var d = DocumentApp.create('Pending App परवानगी तपासणी'); DriveApp.getFileById(d.getId()).setTrashed(true); return 'ok'; }
/** बॅकअप: संपूर्ण Sheet ची प्रत "Pending App Backup" फोल्डरमध्ये (v10.29: सर्वात नवीन 16 फाइल = दोन्ही Sheets च्या शेवटच्या 8 प्रती ठेवल्या जातात) */
function weeklyBackup() {
  var it = DriveApp.getFoldersByName('Pending App Backup'), f = it.hasNext() ? it.next() : DriveApp.createFolder('Pending App Backup'), day = today_(), n = 0, err = [];
  var ids = [ss_().getId()], nid = props_().getProperty('NT_SHEET'); if (nid && ids.indexOf(nid) < 0) ids.push(nid);
  ids.forEach(function (id) { try { var file = DriveApp.getFileById(id); file.makeCopy(file.getName() + ' बॅकअप ' + day, f); n++; } catch (e) { err.push(String((e && e.message) || e)); } });
  if (n === ids.length) { var files = [], fi = f.getFiles(); while (fi.hasNext()) files.push(fi.next());
    files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); }).slice(16).forEach(function (x) { x.setTrashed(true); }); }
  if (n) props_().setProperty('LAST_BACKUP', now_());
  props_().setProperty('BACKUP_ERR', err.join(' | ').slice(0, 300));
  if (n < ids.length) throw new Error('बॅकअप अपूर्ण: ' + err.join(' | '));
}
/** मूळ गुन्ह्यासोबत त्याच्या extra FIR चाही निपटारा */
function closeExtras_(o, rows, more) {
  rows.forEach(function (r, k) {
    var x = toObj_(r);
    if (x.orig !== o.id || String(x.deleted) === '1' || x.status === 'CLOSED') return;
    ['closeDate', 'closeCode', 'closeType', 'closeNo', 'accCount', 'ccNo', 'ccDate'].forEach(function (f) { x[f] = o[f]; });
    if (o.closeCode === 'CC' && !x.csDate) x.csDate = o.csDate;
    x.status = 'CLOSED';
    more.push({ idx: k, o: x, what: o.closeCode === 'CC' ? 'CC मिळाला' : 'निपटारा', detail: closeTxt_(x) + ' (मूळ गुन्हा ' + o.crno + '/' + o.year + ' सोबत)' });
  });
}
/** निपटाऱ्याचे रकाने: AD साठी प्रकार, इतरांसाठी कोड (CC / AF / BF ...) */
function lastClosed_() { try { var m = ''; ntRead_('NMON', NT_MON).forEach(function (r) { if (r[1] === 'closed' && String(r[0]) > m) m = String(r[0]); }); return m; } catch (e) { return ''; } }
var LOCK_F = { type: 'प्रकार', year: 'सन', crno: 'अप. क्र.', date: 'दाखल दिनांक', head: 'Head', sub: 'उप-शीर्ष' };
function ccDateOk_(o) {
  var d = String(o.date || '').slice(0, 10), cs = String(o.csDate || '').slice(0, 10);
  if (isDate_(d) && o.ccDate < d) throw new Error('CC दिनांक दाखल दिनांकाआधीचा आहे (दाखल ' + d + ')');
  if (isDate_(cs) && o.ccDate < cs) throw new Error('CC दिनांक दोषारोपपत्र दिनांकाआधीचा आहे (दोषारोपपत्र ' + cs + ')');
}
function closeFields_(o, p, fix) {
  o.closeDate = needDate_(p.closeDate, 'निपटारा दिनांक');
  var rd0 = String(o.date || '').slice(0, 10);
  if (isDate_(rd0) && o.closeDate < rd0) throw new Error('निपटारा दिनांक दाखल दिनांकाआधीचा आहे (दाखल ' + rd0 + ')');
  if (o.type === 'AD') {
    o.closeType = clean_(p.closeType, 60); if (!o.closeType) throw new Error('निपटाऱ्याचा प्रकार निवडा');
    o.closeCode = ''; o.closeNo = clean_(p.closeNo, 40); o.accCount = '';
    return;
  }
  var code = clean_(p.closeCode, 5).toUpperCase();
  if (!CODES[code]) throw new Error('निपटारा कोड निवडा');
  if (code === 'CC' && !fix) throw new Error('CC साठी "🔢 CC क्र. मिळाला" बटण वापरा');
  o.closeCode = code; o.closeType = CODES[code]; o.closeNo = clean_(p.closeNo, 40);
  o.accCount = accCount_(p.accCount, code === 'CC');
  if (code === 'CC') {
    if (!o.closeNo) throw new Error('CC क्र. भरा');
    o.ccNo = o.closeNo; o.ccDate = o.closeDate;
  } else { o.ccNo = ''; o.ccDate = ''; }
}
function closeTxt_(o) {
  return (o.closeCode || o.closeType) + (o.closeNo ? ' क्र. ' + o.closeNo : '') + ' दि. ' + o.closeDate + (o.accCount !== '' && o.accCount != null ? ' • आरोपी ' + o.accCount : '');
}

function log_(who, ps, id, action, label, detail) {
  var row = [now_(), whoName_(who), ps, id, action, label, String(detail || '').slice(0, 1000)];
  logSheet_().appendRow(row);
  var c = cGet_('log');
  if (c) { c.push(row); if (c.length > 3000) c = c.slice(c.length - 3000); cPut_('log', c); }
  return row;
}

/**
 * FIR PDF वाचणे (Google Drive चे फ्री OCR, मराठी + English).
 * v10.29: PDF कुठेही जतन होत नाही; OCR साठीची तात्पुरती फाइल लगेच काढली जाते.
 */
function firOcr_(who, p) {
  var isImg = !!p.img, b64 = String(p.img || p.data || '');
  if (!b64) throw new Error('फाइल रिकामी पोहोचली. पुन्हा प्रयत्न करा.');
  if (b64.length > 14000000) throw new Error('फाइल खूप मोठी आहे (' + Math.round(b64.length * 0.75 / 1048576) + ' MB)');
  var name = clean_(p.name, 120) || 'FIR.pdf', mime = isImg ? 'image/jpeg' : 'application/pdf';
  var bytes = Utilities.base64Decode(b64);
  if (!isImg && bytes.slice(0, 4).map(function (x) { return String.fromCharCode(x); }).join('') !== '%PDF') throw new Error(name + ': ही PDF फाइल नाही');
  var boundary = 'pl' + newKey_(), meta = JSON.stringify({ title: 'ocr_' + name, mimeType: mime });
  var body = Utilities.newBlob('--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + meta + '\r\n--' + boundary + '\r\nContent-Type: ' + mime + '\r\n\r\n').getBytes()
    .concat(bytes).concat(Utilities.newBlob('\r\n--' + boundary + '--').getBytes());
  var r, code = 0, why = '';
  /* एकाच वेळी अनेक FIR दिल्यास Google 403 / 429 (rate limit) देते: थोडे थांबून पुन्हा */
  for (var k = 0; k < 6; k++) {
    if (k) Utilities.sleep(Math.min(16000, 1500 * Math.pow(2, k - 1)) + Math.floor(Math.random() * 800));
    r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v2/files?uploadType=multipart&convert=true&ocr=true&ocrLanguage=mr', {
      method: 'post', contentType: 'multipart/related; boundary=' + boundary, payload: body,
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
    });
    code = r.getResponseCode(); if (code < 300) break;
    try { var er = JSON.parse(r.getContentText()).error || {}; why = ((er.errors || [])[0] || {}).reason || er.message || ''; } catch (e) { why = ''; }
    if (!(code === 429 || code >= 500 || (code === 403 && /rate|limit|quota|backend|userRateLimit/i.test(why || 'rate')))) break;
  }
  if (code >= 300) throw new Error(code === 403 && /rate|limit|quota/i.test(why) ? 'Google ची मर्यादा (' + why + '): थोड्या वेळाने "पुन्हा वाचा" दाबा.' : 'OCR झाले नाही (' + code + (why ? ': ' + why : '') + '). Apps Script मध्ये setup एकदा Run करून परवानगी द्या.');
  var id = JSON.parse(r.getContentText()).id, text = '';
  try { text = ocrText_(DocumentApp.openById(id).getBody()); } finally { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} }
  /* v10.29: FIR फक्त वाचली जाते; मूळ PDF Drive मध्ये जतन होत नाही */
  log_(who, who.ps || '', '', 'FIR वाचली', name, '');
  return { text: text, doc: '', name: name };
}
/** OCR Doc चा मजकूर: तक्त्याची प्रत्येक ओळ एका ओळीत (कप्पे जागेने वेगळे), म्हणजे "कायदा  कलमे" एकत्र मिळतात */
function ocrText_(body) {
  var out = [];
  for (var i = 0; i < body.getNumChildren(); i++) {
    var el = body.getChild(i), ty = el.getType();
    if (ty === DocumentApp.ElementType.TABLE) {
      var tb = el.asTable();
      for (var r = 0; r < tb.getNumRows(); r++) {
        var row = tb.getRow(r), cells = [];
        for (var c = 0; c < row.getNumCells(); c++) cells.push(row.getCell(c).getText().replace(/\s*\n\s*/g, ' ').trim());
        out.push(cells.filter(String).join('   '));
      }
    } else if (el.getText) out.push(el.getText());
  }
  var t = out.join('\n');
  return t.replace(/\s/g, '') ? t : body.getText();
}
/** FIR ची मूळ PDF Drive फोल्डरमध्ये जतन (फक्त SDPO खात्यात) */
function firSave_(who, p) {
  var b64 = String(p.data || ''), name = clean_(p.name, 120) || 'FIR.pdf';
  if (!b64) throw new Error('फाइल रिकामी पोहोचली');
  var bytes = Utilities.base64Decode(b64);
  if (bytes.slice(0, 4).map(function (x) { return String.fromCharCode(x); }).join('') !== '%PDF') throw new Error(name + ': ही PDF फाइल नाही');
  return { doc: firFolder_().createFile(Utilities.newBlob(bytes, 'application/pdf', name)).getUrl() };
}

/** v7.41: Noting माहिती (JSON) तपासून साठवतो: s = विभाग, बाकी लहान की → संख्या / 80 अक्षरी मजकूर */
function ndClean_(v) {
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { return ''; } }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return '';
  var out = {}, n = 0;
  Object.keys(v).forEach(function (k) {
    if (n >= 30 || !/^[a-z][a-z0-9]{0,5}$/.test(k)) return; var x = v[k];
    if (typeof x === 'number') { if (!isFinite(x) || x < 0 || x > 1e11) return; out[k] = Math.round(x * 1000) / 1000; n++; }
    else if (typeof x === 'string') { x = clean_(x, 80); if (x) { out[k] = x; n++; } }
    else if (k === 'ev' && Array.isArray(x)) { // v10.9: तारखेसह घडामोडी: [तारीख, प्रकार(det|rec|acc|arr|ntc|prv), आकडा]
      x = x.slice(0, 60).filter(function (r) { return Array.isArray(r) && /^\d{4}-\d\d-\d\d$/.test(String(r[0])) && /^(det|rec|acc|arr|ntc|prv)$/.test(String(r[1])); }).map(function (r) { var q = +r[2] || 0; return [String(r[0]), String(r[1]), q >= 0 && q < 1e11 ? Math.round(q * 100) / 100 : 0]; });
      if (x.length) { out[k] = x; n++; } }
    else if ((k === 'jp' || k === 'li') && Array.isArray(x)) { /* jp = जप्त माल, li = चोरीस गेलेला माल (प्रकारानुसार) */ x = x.slice(0, 20).filter(function (r) { return Array.isArray(r) && typeof r[0] === 'string'; }).map(function (r) { var q = +r[1] || 0, c = +r[2] || 0; return [clean_(r[0], 40), q > 0 && q < 1e9 ? Math.round(q * 1000) / 1000 : 0, c > 0 && c < 1e11 ? Math.round(c) : 0]; }).filter(function (r) { return r[0] && (r[1] || r[2]); }); if (x.length) { out[k] = x; n++; } }
  });
  return out.s && n > 1 ? JSON.stringify(out) : '';
}
/* v10.13: नवीन गुन्हा / मर्ग नोंदवताना Noting माहितीची सक्ती सर्व्हरवरही (ॲप, जुनं ॲप किंवा कोणताही मार्ग असो).
   कोणत्या गुन्ह्याला कोणता Noting विभाग लागतो (ॲपच्या NDF प्रमाणे) व त्यातले अनिवार्य रकाने. विभाग नसेल तर काही लागत नाही. */
var ND_NEED = {
  th: { t: 'चोरी', r: [['tc', 'चोरीचे वर्गीकरण'], ['lost', 'चोरीस गेलेला माल']] }, hb: { t: 'घरफोडी', r: [['dn', 'वेळ'], ['hm', 'घरफोडी कशी केली'], ['lost', 'चोरीस गेलेला माल']] },
  rb: { t: 'जबरी चोरी', r: [['rk', 'प्रकार'], ['rp', 'ठिकाण'], ['lost', 'चोरीस गेलेला माल']] }, dc: { t: 'दरोडा', r: [['rk', 'प्रकार'], ['rp', 'ठिकाण'], ['lost', 'चोरीस गेलेला माल']] },
  sn: { t: 'स्नॅचिंग (304 BNS)', r: [['lost', 'चोरीस गेलेला माल']] }, ch: { t: 'फसवणूक', r: [['lost', 'फसवणूक रक्कम']] }, nd: { t: 'अंमली पदार्थ (NDPS)', r: [['nk', 'कारवाईचा प्रकार']] },
  gm: { t: 'जुगार', r: [['gk', 'जुगाराचा प्रकार']] }, pr: { t: 'दारूबंदी', r: [['pk', 'प्रकार']] }, ac: { t: 'अपघात', r: [['ak', 'अपघाताचा प्रकार']] },
  hu: { t: 'दुखापत (A.11 Hurt)', r: [['hr', 'दुखापतीचे कारण'], ['hw', 'शस्त्र']] }, ad: { t: 'मर्ग (ADR)', r: [['dt', 'मर्गाचा प्रकार'], ['sx', 'लिंग'], ['gp', 'गट'], ['cs', 'कारण']] }
};
function ndSecId_(type, head, mh) {
  if (type === 'AD') return 'ad';
  mh = String(mh || '').split(' ')[0];
  if (mh) {
    if (mh === 'D.33') return 'th'; if (mh === 'D.35') return 'hb'; if (/^D\.3[78]$/.test(mh)) return 'rb'; if (/^D\.(39|4[012])$/.test(mh)) return 'dc'; if (mh === 'D.34') return 'sn'; if (mh === 'E.46') return 'ch';
    if (mh === '29') return 'nd'; if (mh === '52') return 'gm'; if (mh === '28') return 'pr'; if (/^(F\.49|A\.3)$/.test(mh)) return 'ac'; if (mh === 'A.11') return 'hu'; return '';
  }
  head = String(head || '');
  var M = { THEFT: 'th', HBT: 'hb', ROBBERY: 'rb', DACOITY: 'dc', SNATCHING: 'sn', CHEATING: 'ch', 'NDPS ACT': 'nd', GAMBLING: 'gm', PROHIBITION: 'pr', HURT: 'hu', 'GRIEVOUS HURT': 'hu', ACCIDENT: 'ac', 'GRIEVOUS ACCIDENT': 'ac', 'SIMPLE ACCIDENT': 'ac', 'RASH AND NEGLIGENCE': 'ac' };
  return M[head] || (type === 'दारूबंदी' ? 'pr' : '');
}
/* नवीन नोंदीत Noting माहिती कमी असल्यास त्रुटीचा मजकूर, नाहीतर '' . bulk / जुनी यादी (excel, recon, old, missed) व 1 नोव्हेंबर 2026 आधीचे गुन्हे वगळले. */
function ndNeedMsg_(nw, src) {
  if (['excel', 'recon', 'old', 'missed'].indexOf(String(src)) >= 0) return '';
  if (String(nw.date).slice(0, 10) < '2026-11-01') return '';
  var v = null; try { v = nw.nd ? JSON.parse(nw.nd) : null; } catch (e) { v = null; }
  var sid = ndSecId_(nw.type, nw.head, v && v.mh); if (!sid) return '';
  var S = ND_NEED[sid], miss = [];
  if (!v || v.s !== sid) miss = S.r.map(function (x) { return x[1]; });
  else {
    S.r.forEach(function (x) { var k = x[0], y = v[k]; if (y === undefined || y === null || y === '') miss.push(x[1]); });
    if (sid === 'pr' && v.pk !== 'पिणे क 85' && !(Array.isArray(v.jp) && v.jp.length)) miss.push('जप्त माल');
  }
  return miss.length ? 'Noting माहिती अपूर्ण: ' + miss.join(', ') + ' (विभाग: ' + S.t + '). ही माहिती भरल्याशिवाय नोंद जतन होणार नाही.' : '';
}
/* v10.9: विसंगती तपासणी: घडामोड व Noting माहितीतील आकड्यांचा ताळमेळ. यादी परत (मजकूर); रिकामी = सर्व ठीक */
function ndCheck_(o, nd) {
  var m = [], v = null; try { v = typeof nd === 'string' ? JSON.parse(nd) : nd; } catch (e) { } if (!v) return m;
  var ev = Array.isArray(v.ev) ? v.ev : [], sum = function (t) { return ev.reduce(function (s, r) { return s + (r[1] === t ? +r[2] || 0 : 0); }, 0); };
  var lost = +v.lost || 0, rec = (+v.rec || 0) + sum('rec');
  if (Array.isArray(v.li) && v.li.length && lost) { var lt = v.li.reduce(function (s, r) { return s + (+r[2] || 0); }, 0); if (lt && Math.abs(lt - lost) > 1) m.push('वस्तूंच्या किंमतींची बेरीज (' + lt + ') व चोरीस गेलेला माल (' + lost + ') जुळत नाही'); }
  if (lost && rec > lost) m.push('वसूल माल (' + rec + ') चोरीस गेलेल्या मालापेक्षा (' + lost + ') जास्त आहे');
  var acc = Number(o.accCount) || Number(o.acc) || 0, det = ev.some(function (r) { return r[1] === 'det'; });
  if (acc && sum('arr') > acc) m.push('अटक (' + sum('arr') + ') आरोपी संख्येपेक्षा (' + acc + ') जास्त आहे');
  ev.forEach(function (r) { if (r[0] > today_()) m.push('घडामोडीची तारीख भविष्यातील आहे: ' + r[0]); else if (String(o.date).slice(0, 10) > r[0]) m.push('घडामोडीची तारीख (' + r[0] + ') गुन्हा दाखल होण्याआधीची आहे'); });
  return m;
}
function ndTxt_(j) { try { var o = JSON.parse(j); return Object.keys(o).filter(function (k) { return k !== 's'; }).map(function (k) { return k + ': ' + (Array.isArray(o[k]) ? o[k].map(function (r) { return r.join(' '); }).join('; ') : o[k]); }).join(', '); } catch (e) { return ''; } }

/* v10: प्रत्येक गुन्ह्याच्या शेवटच्या बदलापूर्वीची ओळ 'UNDO' शीटमध्ये (एक गुन्हा = एक ओळ) */
function undoSheet_() { return sheet_('UNDO', ['id', 'data']); }
function undoPut_(id, after, by, what, row) {
  try {
    var sh = undoSheet_(), n = sh.getLastRow(), v = n > 1 ? sh.getRange(2, 1, n - 1, 1).getValues() : [], r = ['#' + id, JSON.stringify({ a: String(after), b: by, w: what, r: row })];
    for (var i = 0; i < v.length; i++) if (String(v[i][0]) === '#' + id) { sh.getRange(i + 2, 1, 1, 2).setValues([r]); return; }
    if (after) sh.appendRow(r);
  } catch (e) {}
}
function undoGet_(id) {
  try {
    var sh = undoSheet_(), n = sh.getLastRow(); if (n < 2) return null;
    var v = sh.getRange(2, 1, n - 1, 2).getValues();
    for (var i = 0; i < v.length; i++) if (String(v[i][0]) === '#' + id) { var o = JSON.parse(v[i][1]); return o && o.a && o.r && o.r.length ? o : null; }
  } catch (e) {}
  return null;
}


/* =====================================================================
 * Noting • Breakup (व्हर्जन 7): माहिती वेगळ्या Google Sheet मध्ये ("Noting App")
 * NCASE = गुन्ह्याचा MCR head (SDPO मंजूर), उघड, आरोपी • NEV = महिन्याची अटक / सूचनापत्र
 * NCELL = हाताने भरलेले / बदललेले आकडे • NMON = महिना खुला / बंद
 * Noting ची Excel फाइल (नमुना) Drive मधील "Noting App" फोल्डरमध्ये; सूत्रे ॲप ब्राउझरमध्ये चालवते.
 * ===================================================================== */
var NT_CASE = ['key', 'ps', 'reg', 'year', 'cr', 'sec', 'date', 'act', 'head', 'sh1', 'sh2', 'sh3', 'row', 'det', 'detDate', 'acus', 'ok', 'okBy', 'okAt', 'by', 'upd', 'mcr', 'mdis', 'dno', 'ddt']; // mcr: 1 = MCR रजिस्टरमधून आला, 2 = ॲपमधून रजिस्टरमध्ये जोडायचा; dno/ddt = रजिस्टरचा DIS NO / DIS DATE
var NT_REC = ['key', 'side', 'act', 'pair', 'note', 'by', 'at'];
var NT_EV = ['ym', 'key', 'ps', 'reg', 'row', 'prev', 'acc', 'notice', 'arrest', 'by', 'at'];
var NT_CELL = ['ym', 'sheet', 'cell', 'v', 'src', 'why', 'by', 'at'];
var NT_MON = ['ym', 'state', 'by', 'at', 'file'];
/* भरणा केंद्र (v7.1): फॉर्मची स्थिती, याद्या, कलम घट-वाढ, नव्याने उघड, उशिरा निपटारा, सेटिंग्ज */
var NT_FST = ['ym', 'ps', 'sheet', 'state', 'by', 'at'];
var NT_LIST = ['id', 'list', 'ps', 'vals', 'status', 'hist', 'del', 'by', 'at'];
/* कलम वाढ/घट (v7.28): ym = MCR मध्ये ज्या महिन्यात सुधारणा मोजायची; kdate = कलम बदलाची तारीख; kind = वाढ/घट/दुरुस्ती; o* = जुना head (reg, head, sh, MCR ओळी), n* = नवा; act = IPC/BNS (दाखल तारखेवरून); ok = SDPO ने head ठरवून मंजूर केले */
var NT_KAL = ['ym', 'key', 'ps', 'cr', 'year', 'date', 'osec', 'nsec', 'kdate', 'why', 'kind', 'oreg', 'ohead', 'osh', 'orow', 'nreg', 'nhead', 'nsh', 'nrow', 'act', 'ok', 'okBy', 'okAt', 'del', 'by', 'at'];
var NT_NEW = ['ym', 'key', 'ps', 'reg', 'cr', 'year', 'head', 'row', 'ddate', 'arrest', 'notice', 'lost', 'rec', 'note', 'by', 'at'];
var NT_RPT = ['id', 'ps', 'cdate', 'rdate', 'why', 'by', 'at'];
var NT_SET = ['k', 'v', 'by', 'at'];
var NT_FU = ['id', 'ps', 'ym', 'kind', 'note', 'by', 'at', 'done']; // v10.9: पाठपुरावा (kind = fu: PS ने महिन्याचा पाठपुरावा पूर्ण केला) व बंद महिन्यातील बदल (closedchg)
function stamp9_() { return Utilities.formatDate(new Date(), TZ, 'yyyyMMddHHmmss') + Math.floor(Math.random() * 1296).toString(36); }
/* PL मंजुरी (v7.2): पो.स्टे.ने भरलेली नवी नोंद / निपटारा SDPO मंजूर केल्यावरच PL मध्ये; CCTNS वरून SDPO ने जोडलेले अर्धवट गुन्हे (पो.स्टे. IO, कारण, उप-शीर्ष भरतात) */
var NT_Q = ['id', 'kind', 'ps', 'cid', 'label', 'payload', 'state', 'by', 'at', 'dby', 'dat', 'note', 'draft'];
var NT_DR = ['id', 'ps', 'year', 'crno', 'kalam', 'date', 'place', 'io', 'acc', 'type', 'state', 'by', 'at', 'qid'];
/* v7.27: गुन्ह्याचा इतिहास (Noting बाजू): कोणी, केव्हा, काय बदलले */
var NT_HIST = ['key', 'ps', 'at', 'by', 'what', 'detail'];
var NT_LAZY = { NHIST: NT_HIST, NREC: NT_REC, NFST: NT_FST, NLIST: NT_LIST, NKAL: NT_KAL, NNEW: NT_NEW, NRPT: NT_RPT, NSET: NT_SET, NQ: NT_Q, NDR: NT_DR, NFU: NT_FU };

function ntFolder_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('NT_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var f = DriveApp.createFolder('Noting App'); P.setProperty('NT_FOLDER', f.getId()); return f;
}
function ntSS_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('NT_SHEET');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) {} }
  var ss = SpreadsheetApp.create('Noting App (Noting • Breakup माहिती)');
  DriveApp.getFileById(ss.getId()).moveTo(ntFolder_());
  P.setProperty('NT_SHEET', ss.getId());
  [['NCASE', NT_CASE], ['NEV', NT_EV], ['NCELL', NT_CELL], ['NMON', NT_MON]].forEach(function (x, i) {
    var sh = i === 0 ? ss.getSheets()[0].setName(x[0]) : ss.insertSheet(x[0]);
    sh.getRange(1, 1, 1, x[1].length).setValues([x[1]]).setFontWeight('bold'); sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), x[1].length).setNumberFormat('@'); // तारीख / क्रमांक मजकूर म्हणूनच
  });
  return ss;
}
var NT_MIG = false;
function ntSh_(name) {
  var ss = ntSS_(), sh = ss.getSheetByName(name);
  if (name === 'NCASE' && sh && !NT_MIG) { // v7.17: NCASE मध्ये नवे स्तंभ (dno, ddt) आधीच्या पत्रकात जोडणे
    NT_MIG = true;
    if (sh.getLastColumn() < NT_CASE.length) {
      var f = sh.getLastColumn() + 1;
      if (sh.getMaxColumns() < NT_CASE.length) sh.insertColumnsAfter(sh.getMaxColumns(), NT_CASE.length - sh.getMaxColumns());
      sh.getRange(1, 1, 1, NT_CASE.length).setValues([NT_CASE]).setFontWeight('bold');
      sh.getRange(1, f, sh.getMaxRows(), NT_CASE.length - f + 1).setNumberFormat('@');
    }
  }
  if (!sh && NT_LAZY[name]) { // नंतर जोडलेली पत्रके (ताळमेळ, भरणा केंद्र)
    var C = NT_LAZY[name];
    sh = ss.insertSheet(name); sh.getRange(1, 1, 1, C.length).setValues([C]).setFontWeight('bold'); sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), C.length).setNumberFormat('@');
  }
  return sh;
}
function ntRead_(name, cols) {
  var sh = ntSh_(name), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, cols.length).getValues().map(function (r) { return r.map(function (v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v === null || v === undefined ? '' : v); }); });
}
function ntObj_(cols, r) { var o = {}; cols.forEach(function (c, i) { o[c] = r[i]; }); return o; }
function ntYm_(s) { s = String(s || ''); if (!/^\d{4}-\d\d$/.test(s)) throw new Error('महिना चुकीचा'); return s; }

/** Noting पानासाठी माहिती: या वर्षाचे गुन्हे पूर्ण, जुन्यांचे फक्त key → ओळ */
function ntGet(t, ym) { // हलकी आवृत्ती: फक्त गुन्हे, नोंदी (उघड/अटक/सूचनापत्र) व महिना स्थिती
  var who = auth_(t); ym = ntYm_(ym);
  var y = ym.slice(0, 4), cases = [], old = {};
  ntRead_('NCASE', NT_CASE).forEach(function (r) {
    if (!who.all && r[1] !== who.ps) return;
    if (r[6].slice(0, 4) === y || r[16] !== '1') cases.push(r); else old[r[0]] = [r[2], r[12]];
  });
  var ev = ntRead_('NEV', NT_EV).filter(function (r) { return r[0] === ym && (who.all || r[2] === who.ps); });
  var mon = {}; ntRead_('NMON', NT_MON).forEach(function (r) { mon[r[0]] = ntObj_(NT_MON, r); });
  return { ym: ym, cols: { c: NT_CASE, e: NT_EV }, cases: cases, old: old, ev: ev, mon: mon };
}
/** PL अहवालासाठी: उशिरा भरलेले निपटारे (getData सोबत) */
function ntRpt_(who) { try { return ntRead_('NRPT', NT_RPT).filter(function (r) { return who.all || r[1] === who.ps; }); } catch (e) { return []; } }
/* भरणा केंद्राचे फॉर्म (Noting च्या Excel वरून SDPO कार्यालयाच्या ब्राउझरमध्ये तयार होतात) Drive मधील JSON फाइलमध्ये */
var NT_SCH_CACHE = null;
function ntSchema_() {
  if (NT_SCH_CACHE) return NT_SCH_CACHE;
  var id = PropertiesService.getScriptProperties().getProperty('NT_FORMS'); if (!id) return null;
  try { NT_SCH_CACHE = JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8')); } catch (e) { return null; }
  return NT_SCH_CACHE;
}
/** Noting ची Excel (नमुना किंवा बंद महिन्याची) base64 मध्ये */
function ntFile(t, ym) {
  var who = auth_(t);
  if (!who.all) throw new Error('फक्त SDPO कार्यालय');
  var P = PropertiesService.getScriptProperties(), id = P.getProperty(ym === 'PS' ? 'NT_PTPL' : 'NT_TPL');
  if (ym === 'PS') { if (!id) throw new Error('PS Noting ची Excel नमुना फाइल अजून जोडलेली नाही.'); }
  else if (ym) { var m = ntRead_('NMON', NT_MON).filter(function (r) { return r[0] === ym && r[4]; })[0]; if (m) id = m[4]; }
  if (!id) throw new Error('Noting ची Excel फाइल अजून जोडलेली नाही. Noting → सेटिंग्ज मध्ये जोडा.');
  var f = DriveApp.getFileById(id);
  return { name: f.getName(), b64: Utilities.base64Encode(f.getBlob().getBytes()) };
}
function ntUpsert_(name, cols, keyFn, list) {
  var sh = ntSh_(name), data = ntRead_(name, cols), idx = {};
  data.forEach(function (r, i) { idx[keyFn(r)] = i; });
  var add = [];
  list.forEach(function (o) {
    var r = cols.map(function (c) { return o[c] === undefined || o[c] === null ? '' : String(o[c]); }), k = keyFn(r);
    if (k in idx) { var old = data[idx[k]]; cols.forEach(function (c, j) { if (o[c] === undefined) r[j] = old[j]; }); data[idx[k]] = r; }
    else { idx[k] = data.length; data.push(r); add.push(r); }
  });
  if (data.length) sh.getRange(2, 1, data.length, cols.length).setNumberFormat('@').setValues(data);
  return add.length;
}
/* इतिहास नोंद: मागील नोंदींशी तीच (key+what+detail) असेल तर पुन्हा नाही */
function ntHist_(list) {
  if (!list.length) return;
  var sh = ntSh_('NHIST'), n = sh.getLastRow(), seen = {};
  if (n > 1) { var from = Math.max(2, n - 3000); sh.getRange(from, 1, n - from + 1, NT_HIST.length).getValues().forEach(function (r) { seen[r[0] + '|' + r[4] + '|' + r[5]] = 1; }); }
  var add = [];
  list.forEach(function (h) { var k = h[0] + '|' + h[4] + '|' + h[5]; if (seen[k]) return; seen[k] = 1; add.push(h.map(function (v) { return String(v === undefined || v === null ? '' : v).slice(0, 500); })); });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, NT_HIST.length).setNumberFormat('@').setValues(add);
}
function ntAct(t, action, p) {
  var who = auth_(t); p = p || {};
  if (!who.w && !who.all) throw new Error('तुम्हाला फक्त पाहण्याचा अधिकार आहे');
  if (!who.w && ['qlist', 'hist', 'klget', 'tsget'].indexOf(action) < 0) throw new Error('तुम्हाला फक्त पाहण्याचा अधिकार आहे'); // v10.3: SDPO अधिकारी (फक्त पाहणे) Noting मध्ये बदल करू शकत नाही
  if (who.init) throw new Error('आधी तुमचा पासवर्ड बदला (वर 👤 → 🔑 पासवर्ड बदला)'); // v9.6
  var admin = who.admin, lock = (action === 'qlist' || action === 'fuget' || action === 'hist' || action === 'klget' || action === 'regfull' || action === 'recget' || action === 'p1get') ? null : LockService.getScriptLock(); if (lock) lock.waitLock(25000); // फक्त वाचणे: lock ची वाट नाही
  try {
    var stamp = now_(), by = whoName_(who);
    function mine(ps) { if (!who.all && ps !== who.ps) throw new Error('हा गुन्हा तुमच्या पो.स्टे.चा नाही'); }
    /* v9.6: पो.स्टे. फक्त स्वतःची साठवलेली नोंद बदलू शकते (पाठवलेला ps नव्हे, साठवलेल्या ओळीचा ps तपासतो) */
    function own(name, cols, keyFn, psIdx, list, keyOf) {
      if (who.all || !list || !list.length) return;
      var m = {}; ntRead_(name, cols).forEach(function (r) { m[keyFn(r)] = r[psIdx]; });
      list.forEach(function (x) { var k = keyOf(x); if (m[k] && m[k] !== who.ps) throw new Error('ही नोंद तुमच्या पो.स्टे.ची नाही'); });
    }
    function closed(ym) { var m = ntRead_('NMON', NT_MON).filter(function (r) { return r[0] === ym; })[0]; return m && m[1] === 'closed'; }
    if (action === 'case') { // पो.स्टे. / SDPO: गुन्ह्याची सर्वसाधारण माहिती, उघड, आरोपी
      own('NCASE', NT_CASE, function (r) { return r[0]; }, 1, p.list, function (c) { return String(c.key); });
      var L = (p.list || []).map(function (c) {
        mine(c.ps);
        var o = { key: c.key, ps: c.ps, reg: c.reg, year: c.year, cr: c.cr, sec: c.sec, date: c.date, act: c.act, det: c.det, detDate: c.detDate, acus: c.acus, by: by, upd: stamp };
        if (admin && c.head !== undefined) { o.head = c.head; o.sh1 = c.sh1; o.sh2 = c.sh2; o.sh3 = c.sh3; o.row = c.row; }
        if (admin && c.ok !== undefined) { o.ok = c.ok ? '1' : ''; o.okBy = c.ok ? by : ''; o.okAt = c.ok ? stamp : ''; }
        if (admin && c.mcr !== undefined) o.mcr = String(c.mcr);
        return o;
      });
      ntUpsert_('NCASE', NT_CASE, function (r) { return r[0]; }, L);
      ntHist_((p.list || []).reduce(function (H, c) {
        if (admin && c.ok !== undefined) H.push([c.key, c.ps, stamp, by, c.ok ? 'SDPO मंजुरी' : 'मंजुरी रद्द', [c.head, c.sh1, c.sh2, c.sh3].filter(Boolean).join(' / ')]);
        else if (c.det === 'Y') H.push([c.key, c.ps, stamp, by, 'उघड नोंद', c.detDate ? 'दि. ' + c.detDate : '']);
        else if (admin && c.head !== undefined && c.head) H.push([c.key, c.ps, stamp, by, 'head ठरवला', [c.head, c.sh1, c.sh2, c.sh3].filter(Boolean).join(' / ')]);
        return H;
      }, []));
      return { n: L.length, at: stamp };
    }
    if (action === 'ev') { // महिन्याची अटक / सूचनापत्र
      var ym = ntYm_(p.ym); if (closed(ym) && !admin) throw new Error('हा महिना बंद आहे');
      own('NEV', NT_EV, function (r) { return r[0] + '|' + r[1]; }, 2, p.list, function (e) { return ym + '|' + e.key; });
      var E = (p.list || []).map(function (e) { mine(e.ps); return { ym: ym, key: e.key, ps: e.ps, reg: e.reg, row: e.row, prev: e.prev ? '1' : '', acc: e.acc, notice: e.notice, arrest: e.arrest, by: by, at: stamp }; });
      ntUpsert_('NEV', NT_EV, function (r) { return r[0] + '|' + r[1]; }, E);
      ntHist_(E.filter(function (e) { return e.acc || e.notice || e.arrest; }).map(function (e) { return [e.key, e.ps, stamp, by, e.prev ? 'अटक (जुना गुन्हा)' : 'आरोपी / सूचनापत्र / अटक', ym + ': आरोपी ' + (e.acc || 0) + ', सूचनापत्र ' + (e.notice || 0) + ', अटक ' + (e.arrest || 0)]; }));
      return { n: E.length, at: stamp };
    }
    if (action === 'fcell') { // भरणा केंद्र: पो.स्टे. / SDPO फॉर्ममधील आकडे (kind y = फक्त वर्षात)
      var ymf = ntYm_(p.ym); if (closed(ymf) && !admin) throw new Error('हा महिना बंद आहे');
      var sch = ntSchema_(); if (!sch) throw new Error('फॉर्म अजून तयार नाहीत. SDPO कार्यालयाने Noting एकदा उघडावे.');
      var ok = {}; Object.keys(sch.forms || {}).forEach(function (sn) { (sch.forms[sn].cells || []).forEach(function (x) { ok[sn + '!' + x[0]] = x[1]; if (x[5]) ok[sn + '!' + x[5] + '#y'] = x[1]; }); });
      var FC = (p.list || []).map(function (c) {
        var k = c.sheet + '!' + c.cell; if (!(k in ok)) throw new Error('ही चौकट फॉर्ममध्ये नाही: ' + k);
        if (!who.all && ok[k] !== who.ps) throw new Error('ही चौकट तुमच्या पो.स्टे.ची नाही');
        if (/#y$/.test(c.cell) && c.v !== '' && !String(c.why || '').trim()) throw new Error('मागील राहिलेल्या आकड्यासाठी कारण लिहा');
        return { ym: ymf, sheet: c.sheet, cell: c.cell, v: c.v, src: /#y$/.test(c.cell) ? 'yadj' : 'ps', why: c.why || '', by: by, at: stamp };
      });
      ntUpsert_('NCELL', NT_CELL, function (r) { return r[0] + '|' + r[1] + '|' + r[2]; }, FC);
      return { n: FC.length, at: stamp };
    }
    if (action === 'fst') { // फॉर्म पूर्ण / पो.स्टे. तयार (sheet रिकामे = पूर्ण पो.स्टे.)
      var ymS = ntYm_(p.ym);
      var FS = (p.list || []).map(function (x) { mine(x.ps); if (!admin && x.state === 'back') throw new Error('फक्त SDPO परत पाठवू शकतात'); return { ym: ymS, ps: x.ps, sheet: x.sheet || '', state: x.state || '', by: by, at: stamp }; });
      ntUpsert_('NFST', NT_FST, function (r) { return r[0] + '|' + r[1] + '|' + r[2]; }, FS);
      return { n: FS.length, at: stamp };
    }
    if (action === 'list') { // याद्या (तडीपार, मकोका…): नाव जोडा / बदला / काढा, सद्यस्थितीचा इतिहास
      var old3 = {}; ntRead_('NLIST', NT_LIST).forEach(function (r) { old3[r[0]] = r; });
      var LL = (p.list || []).map(function (x) {
        mine(x.ps); var o3 = old3[x.id];
        if (o3 && !who.all && o3[2] !== who.ps) throw new Error('ही नोंद तुमच्या पो.स्टे.ची नाही');
        var hist = []; try { hist = JSON.parse(o3 ? o3[5] || '[]' : '[]'); } catch (e) {}
        if (!o3 || o3[4] !== String(x.status || '')) hist.push([stamp.slice(0, 10), String(x.status || ''), by]);
        return { id: x.id || Utilities.getUuid().slice(0, 8), list: x.list, ps: x.ps, vals: JSON.stringify(x.vals || []), status: x.status || '', hist: JSON.stringify(hist.slice(-20)), del: x.del ? '1' : '', by: by, at: stamp };
      });
      ntUpsert_('NLIST', NT_LIST, function (r) { return r[0]; }, LL);
      return { n: LL.length, at: stamp, rows: LL.map(function (o) { return NT_LIST.map(function (c) { return o[c]; }); }) };
    }
    if (action === 'kal') { // कलम वाढ/घट: पो.स्टे. नोंदवतात; SDPO नवीन head ठरवून मंजूर करतात (तेव्हाच MCR मध्ये मोजले जाते)
      var KL = (p.list || []).map(function (x) {
        mine(x.ps); var o = {}; NT_KAL.forEach(function (c) { if (x[c] !== undefined) o[c] = x[c]; });
        if (!/^\d{4}-\d\d-\d\d$/.test(String(o.kdate || ''))) throw new Error('कलम बदलाची तारीख चुकीची');
        if (String(o.kdate) > today_()) throw new Error('कलम बदलाची तारीख भविष्यातील आहे');
        if (!String(o.nsec || '').trim()) throw new Error('नवीन कलम भरा');
        if (!admin) { ['nreg', 'nhead', 'nsh', 'nrow', 'ok', 'okBy', 'okAt', 'del'].forEach(function (c) { delete o[c]; }); o.ok = ''; }
        else if (x.ok !== undefined) { o.ok = x.ok ? '1' : ''; o.okBy = x.ok ? by : ''; o.okAt = x.ok ? stamp : ''; }
        o.ym = ntYm_(x.ym); if (closed(o.ym) && !admin) throw new Error('हा महिना बंद आहे');
        o.by = by; o.at = stamp; return o;
      });
      ntUpsert_('NKAL', NT_KAL, function (r) { return r[1] + '|' + r[8]; }, KL);
      ntHist_(KL.map(function (k) { return [k.key, k.ps, stamp, by, k.ok === '1' ? 'कलम बदल (मंजूर)' : 'कलम बदल', (k.kdate || '') + ': ' + (k.osec || '') + ' → ' + (k.nsec || '') + (k.why ? ' (' + k.why + ')' : '')]; }));
      return { n: KL.length, at: stamp };
    }
    if (action === 'ncmove') { // कलम बदलानंतर: गुन्ह्याची कीव (reg बदल) व MCR ओळ — NCASE, NEV (ym पासून पुढे), NREC
      if (!admin) throw new Error('हे फक्त SDPO कार्यालय करू शकते');
      var fk = String(p.from || ''), tk = String(p.to || ''), mym = ntYm_(p.ym), nrg = String(p.reg || ''), nrw = String(p.row || ''), mv = 0;
      if (!fk || !tk) throw new Error('गुन्हा सापडला नाही');
      if (fk !== tk) {
        var ncd = ntRead_('NCASE', NT_CASE), hasTo = ncd.some(function (r) { return r[0] === tk; });
        ncd = ncd.filter(function (r) { if (r[0] !== fk) return true; mv++; if (hasTo) return false; r[0] = tk; r[2] = nrg; return true; });
        if (mv) { var shc = ntSh_('NCASE'); shc.getRange(2, 1, shc.getLastRow() - 1, NT_CASE.length).clearContent(); if (ncd.length) shc.getRange(2, 1, ncd.length, NT_CASE.length).setNumberFormat('@').setValues(ncd); }
        var rcd = ntRead_('NREC', NT_REC), rch = 0;
        rcd.forEach(function (r) { if (r[0] === fk) { r[0] = tk; rch++; } });
        if (rch) { var shr = ntSh_('NREC'); shr.getRange(2, 1, rcd.length, NT_REC.length).setNumberFormat('@').setValues(rcd); }
      }
      var evd = ntRead_('NEV', NT_EV), ech = 0;
      evd.forEach(function (r) { if (r[1] === fk && r[0] >= mym) { r[1] = tk; r[3] = nrg || r[3]; if (nrw) r[4] = nrw; ech++; } });
      if (ech) ntSh_('NEV').getRange(2, 1, evd.length, NT_EV.length).setNumberFormat('@').setValues(evd);
      ntHist_([[tk, tk.split('|')[1] || '', stamp, by, 'MCR ओळ बदलली', 'head / वर्ग बदल: ' + fk + ' → ' + tk + (nrw ? ' (ओळ ' + nrw + ')' : '')]]);
      return { moved: mv, ev: ech };
    }
    if (action === 'klget') { // कलम वाढ/घट नोंदी (ym दिल्यास त्या महिन्याच्या; नाहीतर सर्व)
      var KR = ntRead_('NKAL', NT_KAL).filter(function (r) { return (who.all || r[2] === who.ps) && r[23] !== '1' && (!p.ym || r[0] === p.ym); });
      return { cols: NT_KAL, rows: KR };
    }
    if (action === 'kldel') { // चुकीची नोंद काढणे (फक्त SDPO)
      if (!admin) throw new Error('हे फक्त SDPO कार्यालय करू शकते');
      var KD = (p.list || []).map(function (x) { return { ym: x.ym, key: x.key, kdate: x.kdate, del: '1', by: by, at: stamp }; });
      ntUpsert_('NKAL', NT_KAL, function (r) { return r[1] + '|' + r[8]; }, KD);
      return { n: KD.length };
    }
    if (action === 'new') { // मागील गुन्हा या महिन्यात उघड
      own('NNEW', NT_NEW, function (r) { return r[0] + '|' + r[1]; }, 2, p.list, function (x) { return ntYm_(x.ym) + '|' + x.key; });
      var NL = (p.list || []).map(function (x) { mine(x.ps); var o = {}; NT_NEW.forEach(function (c) { if (x[c] !== undefined) o[c] = x[c]; }); o.ym = ntYm_(x.ym); o.by = by; o.at = stamp; return o; });
      ntUpsert_('NNEW', NT_NEW, function (r) { return r[0] + '|' + r[1]; }, NL);
      return { n: NL.length, at: stamp };
    }
    if (action === 'rpt') { // PL: उशिरा भरलेला निपटारा कोणत्या महिन्यात मोजायचा
      own('NRPT', NT_RPT, function (r) { return r[0]; }, 1, p.list, function (x) { return String(x.id); });
      if (!who.all) { var ids9 = {}; rows_().forEach(function (o) { ids9[o.id] = o.ps; }); (p.list || []).forEach(function (x) { if (ids9[x.id] && ids9[x.id] !== who.ps) throw new Error('हा गुन्हा तुमच्या पो.स्टे.चा नाही'); }); }
      var RP = (p.list || []).map(function (x) { mine(x.ps); return { id: x.id, ps: x.ps, cdate: x.cdate, rdate: x.rdate, why: x.why || '', by: by, at: stamp }; });
      ntUpsert_('NRPT', NT_RPT, function (r) { return r[0]; }, RP);
      return { n: RP.length, at: stamp };
    }
        if (action === 'tsget') { // तत्सम: मागील वर्षाचे / मागील महिन्याचे "चालू" आकडे + PS फाइलची रचना
      var yms = {}; (p.yms || []).forEach(function (y) { yms[ntYm_(y)] = 1; });
      var TR = ntRead_('NCELL', NT_CELL).filter(function (r) { return r[1] === 'TS' && yms[r[0]] && (who.all || String(r[2]).split('|')[0] === who.ps); }).map(function (r) { return [r[0], r[2], r[3]]; });
      var pf2 = PropertiesService.getScriptProperties().getProperty('NT_PSCH'), psch = null;
      if (p.schema && pf2) { try { psch = JSON.parse(DriveApp.getFileById(pf2).getBlob().getDataAsString('UTF-8')); } catch (e) {} }
      return { ts: TR, schema: psch };
    }
    if (action === 'tsset') { // तत्सम आकडे जतन (पो.स्टे. फक्त स्वतःचे; SDPO अंतिम सबमिटला स्नॅपशॉट)
      var yt = ntYm_(p.ym); if (closed(yt) && !admin) throw new Error('हा महिना बंद आहे'); // v10.29
      var TL = (p.list || []).map(function (x) {
        var kp = String(x.k).split('|'); if (kp.length !== 3) throw new Error('चुकीची चौकट');
        if (!who.all && kp[0] !== who.ps) throw new Error('ही चौकट तुमच्या पो.स्टे.ची नाही');
        return { ym: yt, sheet: 'TS', cell: x.k, v: x.v, src: 'ts', why: '', by: by, at: stamp };
      });
      ntUpsert_('NCELL', NT_CELL, function (r) { return r[0] + '|' + r[1] + '|' + r[2]; }, TL);
      return { n: TL.length, at: stamp };
    }
if (action === 'hist') { // v7.27: एका गुन्ह्याचा Noting इतिहास (उघड, अटक, सूचनापत्र, कलम, मंजुरी, ताळमेळ, विनंत्या)
      var hk = String(p.key || ''), hc = String(p.cid || ''), hps = String(p.ps || '');
      if (!who.all && hps !== who.ps) throw new Error('हा गुन्हा तुमच्या पो.स्टे.चा नाही');
      function hm(r, i) { return who.all || r[i] === who.ps; } // v10.3: पाठवलेला ps नव्हे, साठवलेल्या ओळीचा ps तपासतो
      var hs = ntRead_('NHIST', NT_HIST).filter(function (r) { return hk && r[0] === hk && (who.all || r[1] === who.ps || !r[1]); });
      return {
        h: hs, c: ntRead_('NCASE', NT_CASE).filter(function (r) { return hk && r[0] === hk && hm(r, 1); })[0] || null,
        e: ntRead_('NEV', NT_EV).filter(function (r) { return hk && r[1] === hk && hm(r, 2); }), k: ntRead_('NKAL', NT_KAL).filter(function (r) { return hk && r[1] === hk && hm(r, 2); }),
        n: ntRead_('NNEW', NT_NEW).filter(function (r) { return hk && r[1] === hk && hm(r, 2); }), q: ntRead_('NQ', NT_Q).filter(function (r) { return hc && r[3] === hc && hm(r, 2); }),
        cc: NT_CASE, ec: NT_EV, kc: NT_KAL, nc: NT_NEW, qc: NT_Q
      };
    }
    if (action === 'qlist') { // PL मंजुरी: रांग व अर्धवट गुन्हे (पो.स्टे. फक्त स्वतःचे)
      var qcut = Utilities.formatDate(new Date(Date.now() - 45 * 864e5), TZ, 'yyyy-MM-dd');
      var QL = ntRead_('NQ', NT_Q).filter(function (r) { return (who.all || r[2] === who.ps) && (r[6] === 'pending' || String(r[8]).slice(0, 10) >= qcut); });
      var DL = ntRead_('NDR', NT_DR).filter(function (r) { return (who.all || r[1] === who.ps) && r[10] !== 'done'; });
      return { q: QL, dr: DL, qc: NT_Q, dc: NT_DR };
    }
    if (action === 'fuget') { // v10.9: या महिन्याचा पाठपुरावा (PS: स्वतःचा; SDPO: सर्व) व बंद महिन्यातील बदलांच्या सूचना
      var fy = ntYm_(p.ym), FR = ntRead_('NFU', NT_FU).filter(function (r) { return (who.all || r[1] === who.ps) && (r[2] === fy || r[3] === 'closedchg' && !r[7]); });
      return { fu: FR.filter(function (r) { return r[3] === 'fu'; }), chg: FR.filter(function (r) { return r[3] === 'closedchg'; }).slice(-100), cols: NT_FU };
    }
    if (action === 'fuput') { // PS: या महिन्याचा पाठपुरावा पूर्ण (प्रत्येक ठाणे एकदा; पुन्हा केल्यास तारीख नवीन)
      var fy2 = ntYm_(p.ym), fps = who.all ? clean_(p.ps).toUpperCase() : who.ps; if (PS_LIST.indexOf(fps) < 0) throw new Error('पो.स्टे. निवडा');
      if (closed(fy2) && !admin) throw new Error('हा महिना बंद आहे');
      var fn2 = Math.max(0, Math.min(5000, Number(p.n) || 0));
      ntUpsert_('NFU', NT_FU, function (r) { return r[0]; }, [{ id: 'F' + fy2 + '|' + fps, ps: fps, ym: fy2, kind: 'fu', note: String(fn2), by: by, at: stamp, done: '1' }]);
      return { at: stamp, by: by };
    }
    if (action === 'fuack') { // SDPO: बंद महिन्यातील बदलाची सूचना पाहिली
      if (!admin) throw new Error('हे फक्त SDPO कार्यालय करू शकते');
      var fa = ntRead_('NFU', NT_FU).filter(function (r) { return (p.ids || []).indexOf(r[0]) >= 0; }).map(function (r) { return { id: r[0], done: '1' }; });
      if (fa.length) ntUpsert_('NFU', NT_FU, function (r) { return r[0]; }, fa);
      return { n: fa.length };
    }
    if (action === 'qadd') { // पो.स्टे. / SDPO: मंजुरीसाठी पाठवा
      var QA = (p.list || []).map(function (x) {
        mine(x.ps); if (['save', 'close', 'cc', 'reopen'].indexOf(x.kind) < 0) throw new Error('चुकीचा प्रकार');
        return { id: 'Q' + new Date().getTime().toString(36) + Math.floor(Math.random() * 1296).toString(36), kind: x.kind, ps: x.ps, cid: x.cid || '', label: String(x.label || '').slice(0, 200), payload: JSON.stringify(x.payload || {}).slice(0, 40000), state: 'pending', by: by, at: stamp, draft: x.draft || '' };
      });
      ntUpsert_('NQ', NT_Q, function (r) { return r[0]; }, QA);
      var dids = QA.filter(function (x) { return x.draft; }).map(function (x) { return { id: x.draft, ps: undefined, state: 'submitted', qid: x.id }; });
      if (dids.length) ntUpsert_('NDR', NT_DR, function (r) { return r[0]; }, dids);
      return { n: QA.length, at: stamp, rows: QA.map(function (o) { return NT_Q.map(function (c) { return o[c] === undefined ? '' : o[c]; }); }) };
    }
    if (action === 'qcancel') { // पो.स्टे.: स्वतःची प्रलंबित विनंती मागे
      var qd = ntRead_('NQ', NT_Q), QC = [], DC = [];
      qd.forEach(function (r) { if (p.ids.indexOf(r[0]) >= 0 && r[6] === 'pending') { mine(r[2]); QC.push({ id: r[0], state: 'cancelled', dby: by, dat: stamp }); if (r[12]) DC.push({ id: r[12], state: 'open' }); } });
      ntUpsert_('NQ', NT_Q, function (r) { return r[0]; }, QC);
      if (DC.length) ntUpsert_('NDR', NT_DR, function (r) { return r[0]; }, DC);
      return { n: QC.length };
    }
    if (!admin) throw new Error('हे फक्त SDPO कार्यालय करू शकते');
    if (action === 'qdec') { // SDPO: मंजूर / नाकारले
      var qd2 = ntRead_('NQ', NT_Q), qm = {}; qd2.forEach(function (r) { qm[r[0]] = r; });
      var QD = [], DD = [];
      (p.list || []).forEach(function (x) {
        var r = qm[x.id]; if (!r || r[6] !== 'pending') return;
        QD.push({ id: x.id, state: x.state === 'approved' ? 'approved' : 'rejected', dby: by, dat: stamp, note: String(x.note || '').slice(0, 300) });
        if (r[12]) DD.push({ id: r[12], state: x.state === 'approved' ? 'done' : 'open' });
      });
      ntUpsert_('NQ', NT_Q, function (r) { return r[0]; }, QD);
      if (DD.length) ntUpsert_('NDR', NT_DR, function (r) { return r[0]; }, DD);
      return { n: QD.length, at: stamp };
    }
    if (action === 'draftadd') { // SDPO: CCTNS Excel वरून अर्धवट गुन्हे (पो.स्टे. उरलेले भरतात)
      var dd = ntRead_('NDR', NT_DR), dk = {}; dd.forEach(function (r) { if (r[10] !== 'done') dk[r[1] + '|' + r[2] + '|' + r[3]] = 1; });
      var DA = [], skip = 0;
      (p.list || []).forEach(function (x) {
        var k = x.ps + '|' + x.year + '|' + x.crno; if (dk[k]) { skip++; return; } dk[k] = 1;
        DA.push({ id: 'R' + new Date().getTime().toString(36) + Math.floor(Math.random() * 46656).toString(36), ps: x.ps, year: x.year, crno: x.crno, kalam: String(x.kalam || '').slice(0, 300), date: x.date, place: String(x.place || '').slice(0, 150), io: String(x.io || '').slice(0, 80), acc: String(x.acc || '').slice(0, 40), type: x.type || '', state: 'open', by: by, at: stamp, qid: '' });
      });
      ntUpsert_('NDR', NT_DR, function (r) { return r[0]; }, DA);
      return { n: DA.length, skip: skip, at: stamp };
    }
    if (action === 'draftdel') {
      var DX = (p.ids || []).map(function (id) { return { id: id, state: 'done' }; });
      ntUpsert_('NDR', NT_DR, function (r) { return r[0]; }, DX);
      return { n: DX.length };
    }
    if (action === 'fschema') { // SDPO: फॉर्मची रचना (Noting च्या Excel वरून)
      var P2 = PropertiesService.getScriptProperties(), fid2 = P2.getProperty('NT_FORMS'), body = JSON.stringify(p.schema || {});
      if (fid2) { try { DriveApp.getFileById(fid2).setContent(body); } catch (e) { fid2 = ''; } }
      if (!fid2) { fid2 = ntFolder_().createFile('भरणा केंद्र फॉर्म.json', body, 'application/json').getId(); P2.setProperty('NT_FORMS', fid2); }
      NT_SCH_CACHE = null;
      return { at: stamp, bytes: body.length };
    }
    if (action === 'set') { // SDPO: dropdown पर्याय, सेटिंग्ज
      var SL = (p.list || []).map(function (x) { return { k: x.k, v: typeof x.v === 'string' ? x.v : JSON.stringify(x.v), by: by, at: stamp }; });
      ntUpsert_('NSET', NT_SET, function (r) { return r[0]; }, SL);
      return { n: SL.length, at: stamp };
    }
    if (action === 'cell') { // हाताने भरलेले / बदललेले आकडे (शेवटचे लागू)
      var ym2 = ntYm_(p.ym);
      var C = (p.list || []).map(function (c) { return { ym: ym2, sheet: c.sheet, cell: c.cell, v: c.v, src: c.src || 'hand', why: c.why || '', by: by, at: stamp }; });
      ntUpsert_('NCELL', NT_CELL, function (r) { return r[0] + '|' + r[1] + '|' + r[2]; }, C);
      return { n: C.length, at: stamp };
    }
    if (action === 'import') { // MCR रजिस्टरमधील जुने गुन्हे (मंजूर head सह)
      var I = (p.list || []).map(function (c) { c.by = by; c.upd = stamp; c.ok = '1'; c.okBy = by; c.okAt = stamp; return c; });
      var added = ntUpsert_('NCASE', NT_CASE, function (r) { return r[0]; }, I);
      return { n: I.length, added: added };
    }
    if (action === 'mcrprune') { // v7.29.0: दुरुस्त रजिस्टर पुन्हा आयात केल्यावर जुन्या (चुकीच्या) key च्या रजिस्टर नोंदी काढणे; ॲपमध्ये मंजूर/जोडलेल्या (mcr≠1) नोंदी तशाच
      if (!admin) throw new Error('हे फक्त SDPO कार्यालय करू शकते');
      var keep = {}, kn = 0; (p.keep || []).forEach(function (k) { keep[k] = 1; kn++; });
      if (kn < 50) throw new Error('रजिस्टर यादी अपूर्ण वाटते, म्हणून काहीही काढले नाही');
      var NC = ntRead_('NCASE', NT_CASE), keepRows = [], gone = [];
      NC.forEach(function (r) { if (r[21] === '1' && !keep[r[0]]) gone.push(r); else keepRows.push(r); });
      if (gone.length) {
        var blank = NT_CASE.map(function () { return ''; }), all2 = keepRows.slice();
        while (all2.length < NC.length) all2.push(blank);
        ntSh_('NCASE').getRange(2, 1, all2.length, NT_CASE.length).setNumberFormat('@').setValues(all2);
        ntHist_(gone.map(function (r) { return [r[0], r[1], stamp, by, 'MCR रजिस्टर पुन्हा आयात: जुनी नोंद काढली', r[0]]; }));
      }
      return { removed: gone.length, keys: gone.slice(0, 40).map(function (r) { return r[0]; }) };
    }
    if (action === 'recget') { // ताळमेळ: MCR रजिस्टरचे गुन्हे (संक्षिप्त) व तुम्ही ठरवलेल्या नोंदी
      var M = ntRead_('NCASE', NT_CASE).filter(function (r) { return r[21] === '1' || r[21] === '2'; }).map(function (r) { return [r[0], r[1], r[2], r[3], r[4], r[6], r[8], r[9], r[22], r[5].slice(0, 80)]; });
      return { mcr: M, rec: ntRead_('NREC', NT_REC) };
    }
    if (action === 'p1get') { // v7.18: MCR भाग 1 चे महिन्याचे जतन केलेले आकडे (फक्त SDPO)
      if (!who.all) throw new Error('फक्त SDPO कार्यालय');
      return { list: ntRead_('NSET', NT_SET).filter(function (r) { return String(r[0]).indexOf('p1|') === 0; }).map(function (r) { return [String(r[0]).slice(3), r[1]]; }) };
    }
    if (action === 'p1put') {
      if (!who.all) throw new Error('फक्त SDPO कार्यालय');
      var pym = ntYm_(p.ym);
      ntUpsert_('NSET', NT_SET, function (r) { return r[0]; }, [{ k: 'p1|' + pym, v: JSON.stringify(p.v || {}), by: by, at: stamp }]);
      return { at: stamp };
    }
    if (action === 'regfull') { // v7.17: पूर्ण MCR रजिस्टरसाठी: मंजूर / रजिस्टरमधील सर्व गुन्हे (सर्व स्तंभ)
      if (!who.all) throw new Error('फक्त SDPO कार्यालय');
      return { cols: NT_CASE, rows: ntRead_('NCASE', NT_CASE).filter(function (r) { return r[16] === '1' || r[21] === '1' || r[21] === '2'; }) };
    }
    if (action === 'rec') { // ताळमेळ: कृती / जोडी / टीप (फक्त नोंद, कोणताही आकडा बदलत नाही)
      var RL = (p.list || []).map(function (x) { return { key: x.key, side: x.side, act: x.act, pair: x.pair, note: x.note, by: by, at: stamp }; });
      ntUpsert_('NREC', NT_REC, function (r) { return r[0]; }, RL);
      ntHist_(RL.map(function (x) { return [x.key, String(x.key).split('|')[0], stamp, by, 'ताळमेळ: ' + (x.act || 'नोंद'), x.note || '']; }));
      return { n: RL.length, at: stamp };
    }
    if (action === 'tpl') { // Noting ची Excel फाइल (नमुना)
      var blob = Utilities.newBlob(Utilities.base64Decode(p.b64), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', p.name || 'NOTING_BREAKUP.xlsx');
      var P = PropertiesService.getScriptProperties(), f = ntFolder_().createFile(blob);
      var oldId = P.getProperty('NT_TPL'); if (oldId) { try { DriveApp.getFileById(oldId).setName('जुना नमुना ' + stamp + ' ' + DriveApp.getFileById(oldId).getName()); } catch (e) {} }
      P.setProperty('NT_TPL', f.getId()); P.setProperty('NT_TPL_YM', p.ym || '');
      return { name: f.getName(), at: stamp };
    }
    if (action === 'ptpl') { // PS Noting ची Excel नमुना फाइल + तिची रचना (एकदाच)
      var blobP = Utilities.newBlob(Utilities.base64Decode(p.b64), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', p.name || 'PS_Noting.xlsx');
      var PP = PropertiesService.getScriptProperties(), fP = ntFolder_().createFile(blobP);
      var oldP = PP.getProperty('NT_PTPL'); if (oldP) { try { DriveApp.getFileById(oldP).setName('जुना PS नमुना ' + stamp + ' ' + DriveApp.getFileById(oldP).getName()); } catch (e) {} }
      PP.setProperty('NT_PTPL', fP.getId());
      var bodyP = JSON.stringify(p.schema || {}), sidP = PP.getProperty('NT_PSCH');
      if (sidP) { try { DriveApp.getFileById(sidP).setContent(bodyP); } catch (e) { sidP = ''; } }
      if (!sidP) PP.setProperty('NT_PSCH', ntFolder_().createFile('PS तत्सम रचना.json', bodyP, 'application/json').getId());
      return { name: fP.getName(), at: stamp };
    }
    if (action === 'snap') { // v8: बंद महिन्याची अहवाल फाइल जशीची तशी (frozen) + Drive backup; वाचणे: b64 नसताना
      if (!who.all) throw new Error('फक्त SDPO कार्यालय');
      var sk = 'SNAP_' + ntYm_(p.ym) + '_' + String(p.kind || '').replace(/[^A-Za-z0-9]/g, ''), P2 = PropertiesService.getScriptProperties();
      if (p.b64) {
        var nm2 = String(p.name || (sk + '.xlsx')).replace(/[\\/:*?"<>|]/g, '_');
        var ff = ntFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(p.b64), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', nm2));
        P2.setProperty(sk, ff.getId()); return { id: ff.getId(), at: stamp };
      }
      var sid = P2.getProperty(sk); if (!sid) return { none: 1 };
      try { var f2 = DriveApp.getFileById(sid); return { name: f2.getName(), b64: Utilities.base64Encode(f2.getBlob().getBytes()) }; } catch (e) { return { none: 1 }; }
    }
    if (action === 'psfile') { // अंतिम सबमिट: पो.स्टे.ची Noting फाइल Drive मध्ये
      var fn = String(p.name || ('PS_Noting ' + p.ps + ' ' + p.ym + '.xlsx')).replace(/[\\/:*?"<>|]/g, '_');
      var fq = ntFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(p.b64), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', fn));
      return { id: fq.getId(), at: stamp };
    }
    if (action === 'balget' || action === 'balput') { // v9.4: महिना बंद करतानाची PL शिल्लक यादी (ताळ्यासाठी); NSET मध्ये 40,000 अक्षरांच्या तुकड्यांत
      var bym = ntYm_(p.ym), bk = 'bal|' + bym;
      if (action === 'balput') {
        var js = JSON.stringify(p.v || {}), parts = [], BL = [];
        for (var bi = 0; bi < js.length; bi += 40000) parts.push(js.slice(bi, bi + 40000));
        parts.forEach(function (s2, i2) { BL.push({ k: bk + '|' + i2, v: s2, by: by, at: stamp }); });
        BL.push({ k: bk, v: String(parts.length), by: by, at: stamp });
        ntUpsert_('NSET', NT_SET, function (r) { return r[0]; }, BL);
        return { at: stamp, n: parts.length };
      }
      var bm = {}; ntRead_('NSET', NT_SET).forEach(function (r) { if (String(r[0]).indexOf(bk) === 0) bm[r[0]] = r; });
      if (!bm[bk]) return { bal: null };
      var bn = Number(bm[bk][1]) || 0, bs = '';
      for (var bj = 0; bj < bn; bj++) { if (!bm[bk + '|' + bj]) return { bal: null }; bs += bm[bk + '|' + bj][1]; }
      try { var bo = JSON.parse(bs); bo.by = bm[bk][2]; bo.at = bm[bk][3]; return { bal: bo }; } catch (e) { return { bal: null }; }
    }
    if (action === 'close' || action === 'reopen') {
      var ym3 = ntYm_(p.ym), fid = '';
      if (action === 'close' && p.b64) fid = ntFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(p.b64), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'NOTING_BREAKUP ' + ym3 + '.xlsx')).getId();
      ntUpsert_('NMON', NT_MON, function (r) { return r[0]; }, [{ ym: ym3, state: action === 'close' ? 'closed' : 'open', by: by, at: stamp, file: action === 'close' ? fid : undefined }]);
      if (action === 'close' && p.carry) { // पुढच्या महिन्यासाठी वर्षाची बेरीज
        var nx = p.next, CC = [];
        Object.keys(p.carry).forEach(function (s) { Object.keys(p.carry[s]).forEach(function (a) { CC.push({ ym: nx, sheet: s, cell: a, v: p.carry[s][a], src: 'carry', why: ym3 + ' पर्यंतची बेरीज', by: by, at: stamp }); }); });
        if (p.prev) Object.keys(p.prev).forEach(function (s) { Object.keys(p.prev[s]).forEach(function (a) { CC.push({ ym: nx, sheet: s, cell: a + '#p', v: p.prev[s][a], src: 'prev', why: ym3 + ' ची एकूण', by: by, at: stamp }); }); }); // भरताना "मागील" म्हणून दिसते
        ntUpsert_('NCELL', NT_CELL, function (r) { return r[0] + '|' + r[1] + '|' + r[2]; }, CC);
      }
      return { ok: 1, at: stamp };
    }
    throw new Error('चुकीची विनंती');
  } finally { if (lock) lock.releaseLock(); }
}
/* टप्पा 2: जुना गुन्हा = दाखल तारीख मागील महिन्याच्या 1 तारखेआधीची (पो.स्टे.साठी SDPO मंजुरीने) */
/* v7.28: महिन्याच्या 5 तारखेपर्यंत मागील महिन्याची नोंद थेट (reporting महिना); 5 नंतर मागील महिना बंद, चालू महिन्याच्या 1 तारखेआधीचा गुन्हा SDPO मंजुरीने */
function oldCut_() { var t = today_(), y = +t.slice(0, 4), m = +t.slice(5, 7); if (+t.slice(8, 10) <= 5) { m--; if (m < 1) { m = 12; y--; } } return y + '-' + ('0' + m).slice(-2) + '-01'; }
/* SDPO ने Excel वरून जोडलेला, अजून भरायचा बाकी असलेला अर्धवट गुन्हा */
function ntDrOk_(id, ps) { try { return ntRead_('NDR', NT_DR).some(function (r) { return r[0] === id && r[1] === ps && r[10] !== 'done'; }); } catch (e) { return false; } }

/* v7.14: न्यायालयाचा निकाल: dropdown पर्याय (सेटिंग्जमधून बदलता येतात) */
var NKL_DEF_ = { r: ['शिक्षा', 'निर्दोष मुक्त (रिहा)', 'दोषमुक्त (Discharge)', 'तडजोड', 'Abated (आरोपी मयत)', 'इतर'], ct: ['JMFC', 'Sessions Court', 'Special Court'] };

/* v7.25: मर्ग (AD) साठी प्रलंबित कारणांची वेगळी यादी (सेटिंग्ज → मर्ग कारणे) */
var ADR_DEF_ = ['तपास सुरू', 'पोस्टमार्टम (PM) रिपोर्ट अप्राप्त', 'सिए रिपोर्ट अप्राप्त', 'व्हिसेरा / FSL अहवाल अप्राप्त', 'साक्षीदारांचे बयान नोंदवणे बाकी', 'मृताच्या नातेवाईकांचा जबाब बाकी', 'घटनास्थळ पंचनामा / निरीक्षण बाकी', 'मृताची ओळख पटवणे बाकी', 'वाहन / आरटीओ निरीक्षण अहवाल बाकी', 'न्यायालयीन / कार्यकारी दंडाधिकारी चौकशी बाकी', 'अ/ब/क फायनल बाकी', 'निर्गतीबाबत अहवाल बाकी'];

/* =====================================================================
 * Noting ॲप (वेगळे ॲप, /noting/): Excel सारखी पत्रके, पो.स्टे. आपापल्या चौकटी भरतात
 * नमुना Excel = ntAct 'tpl' (NT_TPL) • भरलेले आकडे = NBC पत्रक (ym, sheet, cell, v, src ps / hand)
 * महिना बंद = ntAct 'close' • इतिहास (मागील महिना / तत्सम): Drive मध्ये "Noting इतिहास YYYY-MM.json" (NB_H_YYYY-MM)
 * कोणती चौकट कोणत्या पो.स्टे.ची = "Noting चौकटी.json" (NB_OWN), SDPO चे ॲप नमुन्यावरून बनवते
 * ===================================================================== */
NT_LAZY.NBC = NT_CELL;
function nbWho_(who) { return { id: who.id, name: who.name, role: who.role, ps: who.ps, all: who.all, w: who.w, admin: who.admin }; }
function nbJson_(prop) {
  var id = PropertiesService.getScriptProperties().getProperty(prop); if (!id) return null;
  try { return JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8') || 'null'); } catch (e) { return null; }
}
function nbPutJson_(prop, name, obj) {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty(prop), body = JSON.stringify(obj);
  if (id) { try { DriveApp.getFileById(id).setContent(body); return id; } catch (e) {} }
  id = ntFolder_().createFile(name, body, 'application/json').getId(); P.setProperty(prop, id); return id;
}
function nbTpl_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('NT_TPL'); if (!id) return null;
  try { var f = DriveApp.getFileById(id); return { id: id, name: f.getName(), at: Utilities.formatDate(f.getLastUpdated(), TZ, 'yyyy-MM-dd HH:mm'), ym: P.getProperty('NT_TPL_YM') || '' }; } catch (e) { return null; }
}
function nbHistYms_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('NB_HYMS') || '[]'); } catch (e) { return []; } }
/* मोठ्या पत्रकात पूर्ण पत्रक पुन्हा न लिहिता: असलेल्या ओळी जागीच बदला, नव्या शेवटी जोडा */
function nbUpsert_(list) {
  var sh = ntSh_('NBC'), n = sh.getLastRow(), idx = {};
  if (n > 1) sh.getRange(2, 1, n - 1, 3).getValues().forEach(function (r, i) { idx[r[0] + '|' + r[1] + '|' + r[2]] = i + 2; });
  var add = [];
  list.forEach(function (o) {
    var r = NT_CELL.map(function (c) { return o[c] === undefined || o[c] === null ? '' : String(o[c]); }), k = r[0] + '|' + r[1] + '|' + r[2];
    if (idx[k] > 0) sh.getRange(idx[k], 1, 1, r.length).setNumberFormat('@').setValues([r]);
    else if (idx[k] < 0) add[-idx[k] - 1] = r; // याच यादीत आधी आलेली चौकट
    else { add.push(r); idx[k] = -add.length; }
  });
  if (add.length) sh.getRange(n + 1, 1, add.length, NT_CELL.length).setNumberFormat('@').setValues(add);
}

/** महिन्याची माहिती: भरलेले आकडे (सर्वांचे, पो.स्टे.ला पूर्ण पत्रक दिसते), महिना स्थिती, नमुना, इतिहास */
function nfGet(t, ym) {
  var who = auth_(t); ym = ntYm_(ym);
  var cells = ntRead_('NBC', NT_CELL).filter(function (r) { return r[0] === ym; });
  var mon = {}; ntRead_('NMON', NT_MON).forEach(function (r) { mon[r[0]] = ntObj_(NT_MON, r); });
  var own = nbJson_('NB_OWN');
  var rdp = null; try { rdp = nbRdp_(ym); } catch (e) { rdp = { err: String(e && e.message || e) }; }
  if (!who.all) { // v10.3: पो.स्टे.ला चालू महिन्याचे फक्त स्वतःचे आकडे (इतर पो.स्टे.चे नाही)
    var mineC = (own && own.ps && own.ps[who.ps]) || {};
    cells = cells.filter(function (r) { return (mineC[r[1]] || []).indexOf(r[2]) >= 0; });
    if (rdp && !rdp.err) { var r2 = {}; Object.keys(rdp).forEach(function (g) { if (rdp[g][who.ps]) { r2[g] = {}; r2[g][who.ps] = rdp[g][who.ps]; } }); rdp = r2; }
  }
  return { ym: ym, who: nbWho_(who), cols: NT_CELL, cells: cells, mon: mon, tpl: nbTpl_(), own: own ? { tid: own.tid, at: own.at, dv: own.dv || 0 } : null, hist: nbHistYms_(), rdp: rdp };
}
/* v10.6 सुरक्षा: पो.स्टे.ला इतर पो.स्टे.ची Noting माहिती नाही. "नाकार" यादी SDPO च्या ॲपने सूत्रांच्या पूर्ण साखळीवरून बनवलेली (own.dn) */
var NB_NEED_OWN = 'SDPO कार्यालयाने नवीन ॲपमध्ये Noting एकदा उघडल्यावरच पो.स्टे.ला Noting दिसेल (सुरक्षा नियम).';
function nbDeny_(who) {
  var own = nbJson_('NB_OWN'), d = own && (own.dv || 0) >= 2 && own.dn && own.dn[who.ps];
  if (!d) throw new Error(NB_NEED_OWN);
  var o = {}; Object.keys(d).forEach(function (sh) { var m = o[sh] = {}; (d[sh] || []).forEach(function (a) { m[a] = 1; }); });
  return o;
}
function nbHistFor_(h, D) {
  function f(x) { var out = {}; Object.keys(x || {}).forEach(function (sh) { var dd = D[sh] || {}, y = {}; Object.keys(x[sh] || {}).forEach(function (a) { if (!dd[a]) y[a] = x[sh][a]; }); out[sh] = y; }); return out; }
  return { v: f(h && h.v), d: f(h && h.d), at: h && h.at };
}
function xmlUn_(s) { return String(s).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
/* xlsx (XML भाग) मधून नाकार चौकटींचे आकडे / मजकूर काढणे. parts = { 'xl/workbook.xml': text, ... } (फक्त XML), D = { पत्रक: { A1: 1 } } */
function nbStripParts_(parts, D) {
  var rels = parts['xl/_rels/workbook.xml.rels'] || '', wb = parts['xl/workbook.xml'] || '', rid = {}, path = {};
  rels.replace(/<Relationship\b[^>]*>/g, function (t) { var i = /\bId="([^"]+)"/.exec(t), g = /\bTarget="([^"]+)"/.exec(t); if (i && g) rid[i[1]] = g[1]; return t; });
  wb.replace(/<sheet\b[^>]*>/g, function (t) { var n = /\bname="([^"]*)"/.exec(t), r = /\br:id="([^"]+)"/.exec(t); if (n && r && rid[r[1]]) { var g = rid[r[1]]; path[g.charAt(0) === '/' ? g.slice(1) : 'xl/' + g] = xmlUn_(n[1]); } return t; });
  var used = {}, deniedSS = {}, out = {}, n = 0;
  Object.keys(path).forEach(function (pth) {
    var x = parts[pth]; if (x == null) return;
    var dd = D[path[pth]] || {};
    out[pth] = x.replace(/<c\b([^>]*?)(\/>|>([\s\S]*?)<\/c>)/g, function (all, at, end, inner) {
      if (end === '/>') return all;
      var r = /\br="([A-Z]+\d+)"/.exec(at), ref = r ? r[1] : '', isS = /\bt="s"/.test(at), vm = /<v>([\s\S]*?)<\/v>/.exec(inner);
      if (!dd[ref]) { if (isS && vm) used[vm[1]] = 1; return all; }
      if (isS && vm) deniedSS[vm[1]] = 1;
      n++;
      var ni = inner.replace(/<v>[\s\S]*?<\/v>/g, '').replace(/<is>[\s\S]*?<\/is>/g, '');
      var na = /<f\b/.test(ni) ? at : at.replace(/\s+t="[^"]*"/, '');
      return '<c' + na + '>' + ni + '</c>';
    });
  });
  var ss = parts['xl/sharedStrings.xml'];
  if (ss != null) { var i = -1; out['xl/sharedStrings.xml'] = ss.replace(/<si>[\s\S]*?<\/si>|<si\/>/g, function (t) { i++; return deniedSS[i] && !used[i] ? '<si><t></t></si>' : t; }); }
  Object.keys(parts).forEach(function (k) { if (/^xl\/charts\/.*\.xml$/.test(k)) out[k] = parts[k].replace(/<c:(numCache|strCache)>[\s\S]*?<\/c:\1>/g, ''); else if (/^xl\/pivotCache\/pivotCacheRecords/.test(k)) out[k] = parts[k].replace(/<r>[\s\S]*?<\/r>/g, '').replace(/count="\d+"/, 'count="0"'); });
  return { parts: out, n: n };
}
function nbTplFor_(blob, D) {
  var files = Utilities.unzip(blob), parts = {}, keep = [];
  files.forEach(function (f) { var nm = f.getName(); if (/\.(xml|rels)$/i.test(nm)) parts[nm] = f.getDataAsString('UTF-8'); });
  var r = nbStripParts_(parts, D);
  files.forEach(function (f) { var nm = f.getName(); keep.push(r.parts[nm] != null ? Utilities.newBlob(r.parts[nm], 'application/xml', nm) : f); });
  return Utilities.zip(keep, blob.getName() || 'noting.xlsx');
}
/** नमुना Excel (सर्व लॉगिनसाठी: पत्रके दाखवण्यासाठी) किंवा बंद महिन्याची Excel (ym) */
function nfFile(t, ym) {
  var who = auth_(t), id = PropertiesService.getScriptProperties().getProperty('NT_TPL');
  if (ym && !who.all) throw new Error('बंद महिन्याची Excel फक्त SDPO कार्यालयासाठी'); // v10.3
  var D = who.all ? null : nbDeny_(who); // v10.6: पो.स्टे.ला नमुन्यातील इतर पो.स्टे.चे आकडे काढलेली प्रत
  if (ym) { var m = ntRead_('NMON', NT_MON).filter(function (r) { return r[0] === ym && r[4]; })[0]; if (!m) throw new Error('या महिन्याची जतन केलेली Excel नाही'); id = m[4]; }
  if (!id) throw new Error('Noting ची Excel फाइल अजून जोडलेली नाही. SDPO कार्यालयाने ॲपमध्ये एकदा जोडावी.');
  var f = DriveApp.getFileById(id), bl = f.getBlob();
  if (D) bl = nbTplFor_(bl, D);
  return { id: id, name: f.getName(), b64: Utilities.base64Encode(bl.getBytes()) };
}
function nfAct(t, action, p) {
  var who = auth_(t); p = p || {};
  if (action === 'hget') { // महिन्यांचा इतिहास (मागील महिना, तत्सम)
    var out = {}, P0 = PropertiesService.getScriptProperties(), HD = who.all ? null : nbDeny_(who); // v10.6: पो.स्टे.ला फक्त स्वतःच्या चौकटी
    (p.yms || []).slice(0, 4).forEach(function (y) { y = ntYm_(y); var id = P0.getProperty('NB_H_' + y); if (!id) return; try { var h = JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8')); out[y] = HD ? nbHistFor_(h, HD) : h; } catch (e) {} });
    return { h: out };
  }
  if (action === 'oget') { var og = nbJson_('NB_OWN'); if (og && !who.all) delete og.dn; return { own: og }; } // v10.6: नाकार यादी फक्त SDPO ला
  if (action === 'mcr') { // MCR ॲपमधील मंजूर गुन्हे व उघड/अटक नोंदी (फक्त SDPO; बटण दाबल्यावरच)
    if (!who.all) throw new Error('फक्त SDPO कार्यालय');
    var my = ntYm_(p.ym);
    return { ym: my, cols: { c: NT_CASE, e: NT_EV },
      cases: ntRead_('NCASE', NT_CASE).filter(function (r) { return String(r[6]).slice(0, 7) === my; }),
      ev: ntRead_('NEV', NT_EV).filter(function (r) { return r[0] === my; }) };
  }
  if (!who.w) throw new Error('तुम्हाला फक्त पाहण्याचा अधिकार आहे');
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var stamp = now_(), by = whoName_(who);
    if (action === 'cell') { // चौकटीत आकडा: पो.स्टे. फक्त स्वतःच्या चौकटी, SDPO सर्व
      var ym = ntYm_(p.ym), m = ntRead_('NMON', NT_MON).filter(function (r) { return r[0] === ym; })[0];
      if (m && m[1] === 'closed' && !who.admin) throw new Error('हा महिना बंद आहे. बदल हवा असल्यास SDPO कार्यालयाला सांगा.');
      var mine = null;
      if (!who.all) { var own = nbJson_('NB_OWN'); if (!own) throw new Error('SDPO कार्यालयाने ॲप एकदा उघडल्यावर भरता येईल'); mine = (own.ps || {})[who.ps] || {}; }
      var L = (p.list || []).slice(0, 3000).map(function (c) {
        var sh = String(c.sheet || ''), a = String(c.cell || '').toUpperCase();
        if (!/^[A-Z]{1,3}\d{1,5}$/.test(a)) throw new Error('चुकीची चौकट: ' + a);
        if (mine && (mine[sh] || []).indexOf(a) < 0) throw new Error('ही चौकट तुमच्या पो.स्टे.ची नाही: ' + sh.trim() + ' ' + a);
        var v = c.v === null || c.v === undefined ? '' : c.v; if (typeof v === 'string') v = v.slice(0, 500);
        return { ym: ym, sheet: sh, cell: a, v: v, src: who.all ? (c.src === 'pl' ? 'pl' : 'hand') : 'ps', why: who.all ? '' : who.ps, by: by, at: stamp };
      });
      nbUpsert_(L);
      return { n: L.length, at: stamp, by: by };
    }
    if (!who.admin) throw new Error('हे फक्त SDPO कार्यालय करू शकते');
    if (action === 'own') { // कोणत्या चौकटी कोणत्या पो.स्टे.च्या (नमुना बदलल्यावर पुन्हा)
      var o = p.own || {}; o.at = stamp; nbPutJson_('NB_OWN', 'Noting चौकटी.json', o);
      return { at: stamp };
    }
    if (action === 'hput') { // महिन्यांचा इतिहास जतन (जुन्या फाइलींमधून एकदाच / महिना बंद करताना)
      var n = 0, hy = nbHistYms_(); Object.keys(p.h || {}).forEach(function (y) { ntYm_(y); nbPutJson_('NB_H_' + y, 'Noting इतिहास ' + y + '.json', p.h[y]); if (hy.indexOf(y) < 0) hy.push(y); n++; });
      hy.sort(); PropertiesService.getScriptProperties().setProperty('NB_HYMS', JSON.stringify(hy));
      return { n: n, months: hy };
    }
    throw new Error('चुकीची विनंती');
  } finally { lock.releaseLock(); }
}
/* RDP पत्रक: MCR ॲपमधील RDP अहवालाचाच हिशोब (v5.js rdpData, core.js oldGroup), महिन्याचा निपटारा, कालावधी, प्रलंबित कारणे */
function nbKalam_(k) {
  var s = String(k || '').replace(/¼/g, '(').replace(/½/g, ')').replace(/\]/g, ',');
  var ipc = /भाद|भा\.द|IPC/i.test(s);
  s = s.replace(/\d+\/\d+/g, '').replace(/,\s*\(/g, '(').replace(/संहिता,?\s*2023/g, '');
  s = s.split(/सह|मोवाका|मो\.|M\.?V|मपोका|अधि|भादं?व|भा\.द|भान्यास|बी\.?\s?एन|बि\s?\.?एन|BNS|भारतीय/)[0];
  var re = /(\d+)\s*(\([^)]*\)|[a-zA-Zअब](?![a-zA-Z])|अ|ब|बि)?/g, m, out = [];
  while ((m = re.exec(s))) out.push([m[1], m[2] || '']);
  return { ipc: ipc, t: out };
}
function nbSet_(s) { var m = {}; String(s || '').split(/[,\s]+/).forEach(function (x) { if (x) m[x] = 1; }); return m; }
function nbBhag6_(k, B) {
  var r = nbKalam_(k); if (!r.t.length) return null;
  var A = r.ipc ? B.iA : B.bA, O = r.ipc ? B.iO : B.bO, anyA = false;
  for (var i = 0; i < r.t.length; i++) { var n = r.t[i][0], sub = r.t[i][1].replace(/[()\s]/g, ''); if (n === '125' && sub) return false; if (!O[n]) return false; if (A[n]) anyA = true; }
  return anyA;
}
function nbOg_(o, B, HM) {
  if (o.type === 'AD') return 'M';
  if (['15', '6', 'O6', 'J', 'D'].indexOf(String(o.bhag)) >= 0) return String(o.bhag);
  if (o.type === 'दारूबंदी') return 'D';
  var h = HM[o.head];
  if (o.type === 'SLL') return h && h.g === 'J' ? 'J' : 'O6';
  var r = nbBhag6_(o.kalam, B); if (r === true) return '6'; if (r === false) return '15';
  return h && h.g === '6' ? '6' : '15';
}
function nbAgeM_(ds, ref) { var a = String(ds).slice(0, 10).split('-').map(Number), b = ref.split('-').map(Number); return (b[0] - a[0]) * 12 + (b[1] - a[1]) - (b[2] < a[2] ? 1 : 0); }
var RPT_CUT = '2026-12-01';
function nbRdp_(ym) {
  var from = ym + '-01', to = Utilities.formatDate(new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0), TZ, 'yyyy-MM-dd');
  var r0 = bhagRules_(), bA = nbSet_(r0.bA), iA = nbSet_(r0.iA), B = { bA: bA, bO: Object.assign({}, bA, nbSet_(r0.bO)), iA: iA, iO: Object.assign({}, iA, nbSet_(r0.iO)) };
  var HM = {}; heads_().forEach(function (h) { HM[h.h] = h; });
  var RP = {}; try { ntRead_('NRPT', NT_RPT).forEach(function (r) { RP[r[0]] = { cdate: r[2], rdate: r[3] }; }); } catch (e) {}
  function bk(m) { return m < 3 ? 0 : m < 6 ? 1 : m < 12 ? 2 : 3; }
  /* v10.29: MCR ॲपप्रमाणे "५ ते ५" नियम: १ डिसेंबर 2026 पासून भरलेल्या निपटाऱ्याचा महिना = ॲपमध्ये भरल्याची तारीख (१–५ = मागील महिना) */
  var CE = {}; logs_(false).forEach(function (l) { if (l && l[3] && /निपटारा|CC मिळाला/.test(String(l[4] || ''))) { var t = String(l[0]).slice(0, 10); if (!CE[l[3]] || t > CE[l[3]]) CE[l[3]] = t; } });
  function entM(o, cl) {
    var ed = CE[o.id]; if (!ed || ed < RPT_CUT) return '';
    if (+ed.slice(8, 10) > 5) return ed.slice(0, 7);
    var y = +ed.slice(0, 4), m = +ed.slice(5, 7) - 1; if (m < 1) { m = 12; y--; } return y + '-' + ('0' + m).slice(-2);
  }
  var M = {};
  rows_(false).forEach(function (r) {
    var o = {}; COLS.forEach(function (c, i) { o[c] = r[i]; }); o.date = String(o.date).slice(0, 10);
    if (String(o.deleted) === '1' || !o.date || o.date > to) return;
    var g = nbOg_(o, B, HM), cl = o.status === 'CLOSED' && o.closeDate ? String(o.closeDate).slice(0, 10) : '';
    if (o.src === 'missed' && o.date < from) return; // सुटलेला (आधीच निकाली) गुन्हा: MCR प्रमाणे निपटाऱ्यात मोजत नाही
    var cd = cl; // खरा निकाल दिनांक (कालावधीसाठी)
    if (cl && o.src !== 'missed' && RP[o.id] && RP[o.id].cdate === cl) cl = RP[o.id].rdate; // उशिरा भरलेला / SDPO ने हाताने ठरवलेला अहवाल महिना
    else if (cl && o.src !== 'missed') { var em = entM(o, cl); if (em) cl = em + '-01'; }
    if (o.date < from && cl && cl < from) return;
    var R = (M[g] = M[g] || {})[o.ps] = M[g][o.ps] || { s: 0, nw: 0, d: 0, db: [0, 0, 0, 0], e: 0, eb: [0, 0, 0, 0], r: [0, 0, 0, 0] };
    if (o.date < from) R.s++; else R.nw++;
    if (cl && cl <= to) { R.d++; R.db[bk(nbAgeM_(o.date, cd))]++; }
    else {
      R.e++; R.eb[bk(nbAgeM_(o.date, to))]++;
      var rs = String(o.reason || ''), cs = String(o.csDate || '').slice(0, 10);
      R.r[(cs ? cs <= to : o.status === 'CC') ? 0 : /स्टे|स्थगि/.test(rs) ? 1 : /सि\.?\s?ए|सी\.?\s?ए|\bCA\b/i.test(rs) ? 2 : 3]++;
    }
  });
  return M;
}
