export type MobileLocale = 'en-IN' | 'hi-IN' | 'or-IN';

export const LOCALE_OPTIONS: Array<{ code: MobileLocale; label: string }> = [
  { code: 'en-IN', label: 'English' },
  { code: 'hi-IN', label: 'हिन्दी' },
  { code: 'or-IN', label: 'ଓଡ଼ିଆ' },
];

const STRINGS: Record<string, Record<MobileLocale, string>> = {
  appTitle: { 'en-IN': 'CoalFlow Field', 'hi-IN': 'कोलफ्लो फील्ड', 'or-IN': 'କୋଲ୍‌ଫ୍ଲୋ ଫିଲ୍ଡ' },
  signInSubtitle: {
    'en-IN': 'Transporter & Driver mobile workspace (Android & iOS)',
    'hi-IN': 'ट्रांसपोर्टर और ड्राइवर मोबाइल ऐप (Android और iOS)',
    'or-IN': 'ଟ୍ରାନ୍ସପୋର୍ଟର ଏବଂ ଡ୍ରାଇଭର ମୋବାଇଲ୍ ଆପ୍ (Android ଓ iOS)',
  },
  signIn: { 'en-IN': 'Sign in', 'hi-IN': 'साइन इन करें', 'or-IN': 'ସାଇନ୍ ଇନ୍ କରନ୍ତୁ' },
  signOut: { 'en-IN': 'Sign out', 'hi-IN': 'साइन आउट', 'or-IN': 'ସାଇନ୍ ଆଉଟ୍' },
  emailLabel: { 'en-IN': 'Email / User ID', 'hi-IN': 'ईमेल / यूज़र आईडी', 'or-IN': 'ଇମେଲ୍ / ୟୁଜର୍ ଆଇଡି' },
  passwordLabel: { 'en-IN': 'Password', 'hi-IN': 'पासवर्ड', 'or-IN': 'ପାସୱାର୍ଡ' },
  tabHome: { 'en-IN': 'Home', 'hi-IN': 'होम', 'or-IN': 'ହୋମ୍' },
  tabTrips: { 'en-IN': 'Trips', 'hi-IN': 'ट्रिप्स', 'or-IN': 'ଟ୍ରିପ୍' },
  tabPass: { 'en-IN': 'Pass', 'hi-IN': 'पास', 'or-IN': 'ପାସ୍' },
  tabGrievances: { 'en-IN': 'Grievances', 'hi-IN': 'शिकायतें', 'or-IN': 'ଅଭିଯୋଗ' },
  tabCheckIn: { 'en-IN': 'Check-In', 'hi-IN': 'चेक-इन', 'or-IN': 'ଚେକ୍-ଇନ୍' },
  tabQueue: { 'en-IN': 'Queue', 'hi-IN': 'कतार', 'or-IN': 'ଧାଡ଼ି' },
  tabProfile: { 'en-IN': 'Profile', 'hi-IN': 'प्रोफ़ाइल', 'or-IN': 'ପ୍ରୋଫାଇଲ୍' },
  syncPending: { 'en-IN': 'Waiting to send', 'hi-IN': 'भेजना बाकी है', 'or-IN': 'ପଠାଇବାକୁ ବାକି ଅଛି' },
  syncNow: { 'en-IN': 'Sync now', 'hi-IN': 'अभी सिंक करें', 'or-IN': 'ଏବେ ସିଙ୍କ୍ କରନ୍ତୁ' },
  nextPickup: { 'en-IN': 'Next pickup', 'hi-IN': 'अगली पिकअप', 'or-IN': 'ପରବର୍ତ୍ତୀ ପିକଅପ୍' },
  fifoCheckIn: { 'en-IN': 'FIFO Truck Check-In', 'hi-IN': 'FIFO ट्रक चेक-इन', 'or-IN': 'FIFO ଟ୍ରକ୍ ଚେକ୍-ଇନ୍' },
  submitCheckIn: { 'en-IN': 'Join FIFO Queue', 'hi-IN': 'FIFO कतार में जुड़ें', 'or-IN': 'FIFO ଧାଡ଼ିରେ ଯୋଗ ଦିଅନ୍ତୁ' },
  raiseGrievance: { 'en-IN': 'Raise private grievance', 'hi-IN': 'निजी शिकायत दर्ज करें', 'or-IN': 'ବ୍ୟକ୍ତିଗତ ଅଭିଯୋଗ କରନ୍ତୁ' },
  submitGrievance: { 'en-IN': 'Submit Grievance', 'hi-IN': 'शिकायत भेजें', 'or-IN': 'ଅଭିଯୋଗ ପଠାନ୍ତୁ' },
  grievancePrivacy: {
    'en-IN': 'Private: your transporter cannot view this complaint or evidence.',
    'hi-IN': 'निजी: आपका ट्रांसपोर्टर इस शिकायत या साक्ष्य को नहीं देख सकता।',
    'or-IN': 'ବ୍ୟକ୍ତିଗତ: ଆପଣଙ୍କ ଟ୍ରାନ୍ସପୋର୍ଟର ଏହି ଅଭିଯୋଗ ଦେଖିପାରିବେ ନାହିଁ।',
  },
  offlineBadge: {
    'en-IN': 'All updates are saved and up to date',
    'hi-IN': 'सभी अपडेट सहेजे गए और अद्यतन हैं',
    'or-IN': 'ସବୁ ଅପଡେଟ୍ ସୁରକ୍ଷିତ ଏବଂ ଅଦ୍ୟତନ ଅଛି',
  },
};

export function tr(key: string, locale: MobileLocale): string {
  return STRINGS[key]?.[locale] ?? STRINGS[key]?.['en-IN'] ?? key;
}
