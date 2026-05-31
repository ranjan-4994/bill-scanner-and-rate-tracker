import React, { useState } from 'react';
import { 
  BookOpen, 
  HelpCircle, 
  Sparkles, 
  Upload, 
  FolderIcon, 
  Search, 
  Share2, 
  Smartphone, 
  CheckCircle,
  TrendingUp,
  Languages,
  ArrowRight
} from 'lucide-react';

export default function HelpManual() {
  const [lang, setLang] = useState<'both' | 'en' | 'hi'>('both');

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12 animate-fade-in">
      {/* Title & Language Toggle Bar */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-stone-850" />
            <h2 className="text-lg font-extrabold text-stone-950">App User Manual & Guide</h2>
          </div>
          <p className="text-xs text-stone-400 font-bold mt-0.5">
            Learn step-by-step how to utilize the Bill Scanner & Price Tracker features.
          </p>
        </div>

        {/* Language Tabs */}
        <div className="flex bg-stone-100 p-1 rounded-xl self-start sm:self-auto shrink-0 border border-stone-200/50">
          <button
            onClick={() => setLang('both')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
              lang === 'both' ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-500 hover:text-stone-900'
            }`}
          >
            <Languages className="w-3.5 h-3.5" />
            Both (दोनों)
          </button>
          <button
            onClick={() => setLang('en')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              lang === 'en' ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-500 hover:text-stone-900'
            }`}
          >
            English Only
          </button>
          <button
            onClick={() => setLang('hi')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              lang === 'hi' ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-500 hover:text-stone-900'
            }`}
          >
            हिंदी (Hindi)
          </button>
        </div>
      </div>

      {/* Main Feature Guide Steps */}
      <div className="space-y-4">
        
        {/* Step 1: Uploading a Bill */}
        <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-xs transition hover:border-stone-300">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-stone-100 rounded-xl text-stone-900 shrink-0 border border-stone-200">
              <Upload className="w-5 h-5" />
            </div>
            <div className="space-y-4 flex-1">
              <div>
                <span className="text-[10px] font-mono font-bold text-stone-405 uppercase tracking-wider block">FEATURE 01 / विशेषता 01</span>
                <h3 className="text-md font-extrabold text-stone-900 mt-0.5">Bill Scan & AI Digitization / बिल स्कैन व एआई डिजिटलीकरण</h3>
              </div>

              {/* EN translation */}
              {(lang === 'en' || lang === 'both') && (
                <div className="text-stone-600 space-y-1.5 text-xs font-sans leading-relaxed">
                  <p className="font-bold text-stone-800">🇬🇧 English Guide:</p>
                  <ul className="list-disc list-inside space-y-1 pl-1">
                    <li>Navigate to the <span className="font-semibold text-stone-900">Upload Bill</span> tab from the top navigation.</li>
                    <li>Drag and drop or select a snapshot of your invoice or paper receipt (JPG, PNG, or PDF).</li>
                    <li>The system is backed by <span className="font-semibold text-stone-900">Gemini AI</span>, which transcribes the merchant name, invoice date, items, rates, discounts, taxes, and final bills total automatically.</li>
                    <li>Always check the digitized <span className="font-semibold text-amber-700 bg-amber-50 px-1 rounded">Draft Copy</span>, edit any discrepancies, and press <strong>Save Bill to cabinet</strong> to process it.</li>
                  </ul>
                </div>
              )}

              {/* HI translation */}
              {(lang === 'hi' || lang === 'both') && (
                <div className="text-stone-600 space-y-1.5 text-xs font-sans leading-relaxed pt-3 border-t border-stone-100 md:border-t-0 md:pt-0">
                  <p className="font-bold text-stone-800">🇮🇳 हिंदी निर्देश:</p>
                  <ul className="list-disc list-inside space-y-1 pl-1">
                    <li>मेन्यू से <span className="font-semibold text-stone-900">Upload Bill</span> (बिल अपलोड करें) टैब पर जाएं।</li>
                    <li>अपने बिल या रसीद की स्पष्ट तस्वीर (JPG, PNG, या PDF) अपलोड करें या ड्रैग-एंड-ड्रॉप करें।</li>
                    <li>यह सिस्टम <span className="font-semibold text-stone-900">Gemini AI</span> द्वारा संचालित है, जो बिल में से व्यापारी का नाम, तिथि, वस्तुओं के दाम, छूट और कुल राशि खुद निकाल लेता है।</li>
                    <li>डिजिटल किए गए <span className="font-semibold text-amber-700 bg-amber-50 px-1 rounded">ड्राफ्ट कॉपी</span> की जांच करें, कुछ बदलाव करना हो तो करें, और <strong>Save Bill</strong> पर क्लिक करके सहेजें।</li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Step 2: Directories organization & Folder views */}
        <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-xs transition hover:border-stone-300">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-stone-100 rounded-xl text-stone-900 shrink-0 border border-stone-200">
              <FolderIcon className="w-5 h-5" />
            </div>
            <div className="space-y-4 flex-1">
              <div>
                <span className="text-[10px] font-mono font-bold text-stone-405 uppercase tracking-wider block">FEATURE 02 / विशेषता 02</span>
                <h3 className="text-md font-extrabold text-stone-900 mt-0.5">Supplier Wise Folder / आपूर्तिकर्ता अनुसार डिजिटल फ़ोल्डर</h3>
              </div>

              {/* EN translation */}
              {(lang === 'en' || lang === 'both') && (
                <div className="text-stone-600 space-y-1.5 text-xs font-sans leading-relaxed">
                  <p className="font-bold text-stone-800">🇬🇧 English Guide:</p>
                  <ul className="list-disc list-inside space-y-1 pl-1">
                    <li>Go to the <span className="font-semibold text-stone-900">Supplier Wise Folder</span> tab.</li>
                    <li>The panel groups all saved invoices neatly into individual Supplier folders on the left navigation.</li>
                    <li>Clicking a folder opens the list of digitized bills. Selecting any bill node displays the item details on the right screen.</li>
                    <li>You can download files, review total taxes, change details later, or delete any corrupted entries anytime offline.</li>
                  </ul>
                </div>
              )}

              {/* HI translation */}
              {(lang === 'hi' || lang === 'both') && (
                <div className="text-stone-600 space-y-1.5 text-xs font-sans leading-relaxed pt-3 border-t border-stone-100 md:border-t-0 md:pt-0">
                  <p className="font-bold text-stone-800">🇮🇳 हिंदी निर्देश:</p>
                  <ul className="list-disc list-inside space-y-1 pl-1">
                    <li>मेन्यू से <span className="font-semibold text-stone-900">Supplier Wise Folder</span> टैब पर जाएं।</li>
                    <li>यह पैनल आपकी सभी सहेजी गई रसीदों को बाईं ओर आपूर्तिकर्ताओं (सप्लायर्स) के अनुसार अलग-अलग डिजिटल फ़ोल्डर में दिखाता है।</li>
                    <li>किसी फ़ोल्डर पर क्लिक करके आप उसमें सहेजे गए बिलों को देख सकते हैं, तथा उसकी वस्तुओं और कीमतों की रसीद दाईं ओर देख सकते हैं।</li>
                    <li>आप फाइलें सहेज सकते हैं, विवरण को फिर से संपादित (Edit) कर सकते हैं, तथा अवांछित बिलों को हटा सकते हैं।</li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Step 3: Search Pricing analysis details */}
        <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-xs transition hover:border-stone-300">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-stone-100 rounded-xl text-stone-900 shrink-0 border border-stone-200">
              <Search className="w-5 h-5" />
            </div>
            <div className="space-y-4 flex-1">
              <div>
                <span className="text-[10px] font-mono font-bold text-stone-405 uppercase tracking-wider block">FEATURE 03 / विशेषता 03</span>
                <h3 className="text-md font-extrabold text-stone-900 mt-0.5">Search Items Room / आइटम की खोज व मूल्य तुलना</h3>
              </div>

              {/* EN translation */}
              {(lang === 'en' || lang === 'both') && (
                <div className="text-stone-600 space-y-1.5 text-xs font-sans leading-relaxed">
                  <p className="font-bold text-stone-800">🇬🇧 English Guide:</p>
                  <ul className="list-disc list-inside space-y-1 pl-1">
                    <li>Select the <span className="font-semibold text-stone-900">Search Items</span> tab to compare item prices side-by-side.</li>
                    <li>Type any portion of the item name in the responsive query bar.</li>
                    <li>The system instantly displays standard purchase rates from all vendors.</li>
                    <li><strong>No Clutter:</strong> To keep workspace focused, the search results show current standard pricing metrics cleanly without clogging the window with older historical updates or complex graphs.</li>
                  </ul>
                </div>
              )}

              {/* HI translation */}
              {(lang === 'hi' || lang === 'both') && (
                <div className="text-stone-600 space-y-1.5 text-xs font-sans leading-relaxed pt-3 border-t border-stone-100 md:border-t-0 md:pt-0">
                  <p className="font-bold text-stone-800">🇮🇳 हिंदी निर्देश:</p>
                  <ul className="list-disc list-inside space-y-1 pl-1">
                    <li>अलग-अलग सप्लायर्स से वस्तुओं की दरों की तुलना करने के लिए <span className="font-semibold text-stone-900">Search Items</span> का चयन करें।</li>
                    <li>सर्च बार में आइटम का आंशिक नाम लिखें।</li>
                    <li>यह प्रणाली त्वरित रूप से सभी सप्लायर्स की वर्तमान दरों को प्रदर्शित करती है।</li>
                    <li><strong>आसान डिज़ाइन:</strong> काम को आसान बनाने के लिए, पुराने या फालतू डेटा के इतिहास के बिना सीधे केवल वर्तमान दरें और आंकड़े ही दिखाई देंगे।</li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Step 4: manual bill registration */}
        <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-xs transition hover:border-stone-300">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-stone-100 rounded-xl text-stone-900 shrink-0 border border-stone-200">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="space-y-4 flex-1">
              <div>
                <span className="text-[10px] font-mono font-bold text-stone-405 uppercase tracking-wider block">FEATURE 04 / विशेषता 04</span>
                <h3 className="text-md font-extrabold text-stone-900 mt-0.5">Manual Bill Entry / मैनुअल बिल प्रविष्टि</h3>
              </div>

              {/* EN translation */}
              {(lang === 'en' || lang === 'both') && (
                <div className="text-stone-600 space-y-1.5 text-xs font-sans leading-relaxed">
                  <p className="font-bold text-stone-800">🇬🇧 English Guide:</p>
                  <ul className="list-disc list-inside space-y-1 pl-1">
                    <li>If you do not want to scan a receipt, click on <span className="font-semibold text-stone-900">Manual Bill Entry</span>.</li>
                    <li>Pick your supplier, enter custom product parameters (e.g. Unit and rate tags like "₹120 per kg" or "₹15 per bottle"), and save securely.</li>
                    <li>This populates the directory structures instantly, giving you offline flexibility for any hand-to-hand transactions.</li>
                  </ul>
                </div>
              )}

              {/* HI translation */}
              {(lang === 'hi' || lang === 'both') && (
                <div className="text-stone-600 space-y-1.5 text-xs font-sans leading-relaxed pt-3 border-t border-stone-100 md:border-t-0 md:pt-0">
                  <p className="font-bold text-stone-800">🇮🇳 हिंदी निर्देश:</p>
                  <ul className="list-disc list-inside space-y-1 pl-1">
                    <li>यदि आप किसी रसीद को स्कैन नहीं करना चाहते, तो <span className="font-semibold text-stone-900">Manual Bill Entry</span> पर क्लिक करें।</li>
                    <li>अपने आपूर्तिकर्ता (सप्लायर) को चुनें, आइटम का नाम, इकाई (unit) जैसे कि "per kg" या "per bottle" और दर (rate) दर्ज करके सुरक्षित करें।</li>
                    <li>यह आपके ऑफलाइन लेनदेन को भी आपके डिजिटल फ़ोल्डरों में बिना किसी स्कैन के सुरक्षित करने की सुविधा देता है।</li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Step 5: Sharing cabinets */}
        <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-xs transition hover:border-stone-300">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-stone-100 rounded-xl text-stone-900 shrink-0 border border-stone-200">
              <Share2 className="w-5 h-5" />
            </div>
            <div className="space-y-4 flex-1">
              <div>
                <span className="text-[10px] font-mono font-bold text-stone-405 uppercase tracking-wider block">FEATURE 05 / विशेषता 05</span>
                <h3 className="text-md font-extrabold text-stone-900 mt-0.5">Cabinet Sharing / कैबिनेट साझाकरण (सहयोग)</h3>
              </div>

              {/* EN translation */}
              {(lang === 'en' || lang === 'both') && (
                <div className="text-stone-600 space-y-1.5 text-xs font-sans leading-relaxed">
                  <p className="font-bold text-stone-800">🇬🇧 English Guide:</p>
                  <ul className="list-disc list-inside space-y-1 pl-1">
                    <li>Share directories with business partners or staff on the <span className="font-semibold text-stone-900">Cabinet Sharing</span> tab.</li>
                    <li>Input the email address of any registered app user.</li>
                    <li>Assign privileges: <span className="font-semibold text-stone-900">"View Only"</span> permits looking up unit rates without making updates, whereas <span className="font-semibold text-stone-905">"Full Access"</span> allows updating records.</li>
                  </ul>
                </div>
              )}

              {/* HI translation */}
              {(lang === 'hi' || lang === 'both') && (
                <div className="text-stone-600 space-y-1.5 text-xs font-sans leading-relaxed pt-3 border-t border-stone-100 md:border-t-0 md:pt-0">
                  <p className="font-bold text-stone-800">🇮🇳 हिंदी निर्देश:</p>
                  <ul className="list-disc list-inside space-y-1 pl-1">
                    <li>अपने सहयोगियों, मुनीम, या स्टाफ के साथ अपने खातों को साझा करने के लिए <span className="font-semibold text-stone-900">Cabinet Sharing</span> टैब पर जाएं।</li>
                    <li>सहयोगी का पंजीकृत ईमेल दर्ज करें।</li>
                    <li>अधिकार असाइन करें: <span className="font-semibold text-stone-900">"View Only"</span> अधिकार से वे बिना बदलाव किए सिर्फ दरें देख सकेंगे, और <span className="font-semibold text-stone-905">"Full Access"</span> से वे बिल जोड़ या बदल भी सकेंगे।</li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>

      </div>

      {/* Quick FAQ Checklist Card */}
      <div className="bg-stone-900 border border-stone-850 rounded-2xl p-6 shadow-md text-white min-h-[140px] flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <h4 className="font-extrabold text-sm flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-emerald-400 animate-pulse" />
            Need help with AI scanning issues?
          </h4>
          <p className="text-xs text-stone-400 leading-relaxed max-w-lg">
            Ensure the invoice paper snapshot is clean and well-lit. If the scanned currency or merchant name shows minor inaccuracies, simply fix them manually in the review draft pane before pressing Save.
          </p>
        </div>
        <button
          onClick={() => {
            // Simply switch lang to help toggle
            setLang(prev => prev === 'en' ? 'hi' : 'en');
          }}
          className="px-4 py-2 bg-white hover:bg-stone-100 text-stone-950 font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition whitespace-nowrap self-start md:self-auto shrink-0 shadow cursor-pointer"
        >
          Toggle Selected Language
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
