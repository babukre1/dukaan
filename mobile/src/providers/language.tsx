import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import * as SecureStore from 'expo-secure-store'
import { Alert as NativeAlert, TextInput as NativeTextInput, Text as NativeText, type TextProps, type TextInputProps } from 'react-native'

type Language = 'en' | 'so'
const words: Record<string, string> = {
  'Net sales after returns': 'Iibka kadib alaabta la celiyey',
  'Profit estimate unavailable without verified sales currency and costs': 'Qiyaasta faa’iidada lama heli karo ilaa la xaqiijiyo lacagta iibka iyo kharashka alaabta.',
  Expenses: 'Kharashaadka', 'Add expense': 'Ku dar kharash', 'Edit expense': 'Wax ka beddel kharashka',
  'Expense details': 'Faahfaahinta kharashka', 'Expense categories': 'Qaybaha kharashaadka', 'Expense category': 'Qaybta kharashka',
  'Expense report': 'Warbixinta kharashaadka', 'Expense history': 'Taariikhda kharashaadka', 'Search expenses': 'Raadi kharashaadka',
  Today: 'Maanta', 'Last 7 days': '7-dii maalmood ee u dambeeyey', 'This month': 'Bishan', 'Custom dates': 'Dooro taariikhaha',
  'Expenses today': 'Kharashaadka maanta', 'Expenses this month': 'Kharashaadka bishan', 'No expenses this month or week': 'Kharash lama diiwaangelin bishan ama toddobaadkan',
  'No active expenses in this period': 'Muddadan kharash firfircoon ma jiro', 'No matching expenses': 'Kharash ku habboon lama helin',
  'Save expense': 'Kaydi kharashka', 'Expense saved': 'Kharashka waa la kaydiyey', 'Void expense': 'Buri kharashka',
  'This expense will stay in history and be excluded from totals.': 'Kharashkani wuxuu ku sii jiri doonaa taariikhda, wadartana kuma jiri doono.',
  'Enter a reason for voiding': 'Geli sababta burinta', 'Recorded by': 'Diiwaangeliyey', Reference: 'Tixraac',
  'Category name': 'Magaca qaybta', 'Add category': 'Ku dar qayb', 'Rename category': 'Beddel magaca qaybta',
  'Archive category': 'Kaydi qaybta', 'Past expenses will keep this category.': 'Kharashaadkii hore waxay sii haysanayaan qaybtan.',
  'Enter a category name': 'Geli magaca qaybta', 'Complete the required expense fields': 'Buuxi meelaha khasabka ah',
  'Enter a positive amount with up to two decimals': 'Geli lacag ka badan eber oo leh ugu badnaan laba jajab',
  'Expense editing is unavailable': 'Wax ka beddelka kharashka lama heli karo',
  'Expense date (YYYY-MM-DD)': 'Taariikhda kharashka (YYYY-MM-DD)', 'From (YYYY-MM-DD)': 'Laga bilaabo (YYYY-MM-DD)', 'To (YYYY-MM-DD)': 'Ilaa (YYYY-MM-DD)',
  'Manage debts': 'Maamul deymaha', 'Select a customer to record debt or receive a payment.': 'Dooro macmiil si aad deyn u diiwaangeliso ama lacag-bixin u qabato.',
  'Record debt': 'Diiwaangeli deyn', 'Saving...': 'Waa la kaydinayaa...', 'No customers found.': 'Macaamiil lama helin.', Previous: 'Hore', Next: 'Xiga',
  'Actual counted quantity': 'Tirada la tiriyey', 'Current stock': 'Kaydka hadda', 'Quantity to add': 'Tirada lagu darayo', 'Reason': 'Sababta', 'Reason (optional)': 'Sababta (ikhtiyaari)',
  'Address (optional)': 'Cinwaanka (ikhtiyaari)', 'Phone number (optional)': 'Telefoonka (ikhtiyaari)', 'Description (optional)': 'Sharaxaad (ikhtiyaari)', 'Note (optional)': 'Faallo (ikhtiyaari)',
  'Existing debt (optional)': 'Deyntii hore (ikhtiyaari)', 'Purchase cost (optional)': 'Qiimaha iibsiga (ikhtiyaari)', 'Unit cost (optional)': 'Qiimaha halkii halbeeg (ikhtiyaari)',
  'Reference (optional)': 'Tixraac (ikhtiyaari)', 'Payment amount': 'Lacagta la bixinayo', 'Search by name or phone': 'Ku raadi magaca ama telefoonka',
  'Initial unpaid': 'Deynta bilowga', 'Paid at sale': 'La bixiyey markii la iibiyey', 'Total paid': 'Wadarta la bixiyey', 'Reduce customer debt': 'Ka jar deynta macmiilka',
  'Return products': 'Celi alaabta', 'Void sale': 'Burin iibka', 'Sale': 'Iib', 'Save sale': 'Kaydi iibka', 'Confirm sale': 'Xaqiiji iibka',
  'Thank you!': 'Mahadsanid!', 'Walk-in': 'Macmiil aan diiwaangashanayn', Date: 'Taariikh', Until: 'Ilaa',
  'Add at least one product.': 'Ku dar ugu yaraan hal alaab.', 'Every quantity must be greater than zero.': 'Tirada alaab kasta waa inay eber ka badan tahay.',
  'Select a customer for credit or partial payment.': 'Dooro macmiil marka iibku deyn yahay ama qayb la bixiyo.',
  'Discount must be between zero and the subtotal.': 'Qiimo-dhimistu waa inay u dhexaysaa eber iyo wadarta hore.',
  'A partial payment must be greater than zero and less than the total.': 'Lacagta qayb ahaan la bixinayo waa inay eber ka badan tahay, wadartana ka yar tahay.',
  'Enter at least one return quantity.': 'Geli tirada ugu yaraan hal alaab oo la celinayo.',
  'Debt reduction cannot exceed the estimated return value.': 'Deynta laga jarayo kama badnaan karto qiimaha alaabta la celinayo.',
  'Full name is required': 'Magaca oo dhan waa loo baahan yahay', 'Password must be at least 8 characters and include a letter and a number': 'Furaha sirta waa inuu leeyahay ugu yaraan 8 xaraf, kuna jiraan xaraf iyo lambar',
  'Login failed': 'Soo geliddu way fashilantay', 'An unexpected error occurred': 'Cilad aan la filayn ayaa dhacday', 'Unable to save sale': 'Iibka lama kaydin karin',
  'Session is no longer valid': 'Fadhigaagu wuu dhammaaday', 'Session is invalid or expired': 'Fadhigaagu waa khaldan yahay ama wuu dhacay',
  'Language': 'Luqadda', 'Go back': 'Dib u noqo', Notifications: 'Ogeysiisyada', 'Shop owner': 'Mulkiilaha dukaanka',
  Home: 'Hoyga', Customers: 'Macaamiisha', Sales: 'Iibka', Stock: 'Kaydka', More: 'Dheeraad', Settings: 'Dejinta',
  'Business overview': 'Guudmarka ganacsiga', "Today's sales": 'Iibka maanta', 'Sales value': 'Qiimaha iibka', 'Number of sales': 'Tirada iibka',
  'Sales payments': 'Lacagaha iibka', 'Credit sales': 'Iibka deynta', 'Customer debt': 'Deynta macaamiisha', 'Outstanding debt': 'Deynta harsan',
  'Customers with debt': 'Macaamiisha deynta leh', 'Debt repayments today': 'Deyn-bixinta maanta', Inventory: 'Alaabta kaydka', Products: 'Alaabta',
  'Low stock': 'Kayd yar', 'Out of stock': 'Kaydku wuu dhammaaday', 'Phone number': 'Lambarka telefoonka', Password: 'Furaha sirta',
  'Log in': 'Soo gal', 'Log out': 'Ka bax', 'Small shop management for shop owners': 'Maamulka dukaamada yaryar',
  'Change password': 'Beddel furaha sirta', 'Current password': 'Furaha hadda', 'New password': 'Furaha cusub', 'Confirm password': 'Xaqiiji furaha',
  'Shop profile': 'Xogta dukaanka', 'Owner profile': 'Xogta mulkiilaha', 'Subscription status': 'Xaaladda rukumashada', 'Not assigned': 'Lama qoondeyn',
  'New sale': 'Iib cusub', 'Create sale': 'Diiwaangeli iib', 'Search sale number': 'Raadi lambarka iibka', All: 'Dhammaan', Paid: 'La bixiyey', Credit: 'Deyn', Partial: 'Qayb la bixiyey',
  Cart: 'Dambiisha', Payment: 'Lacag-bixin', Customer: 'Macmiil', Discount: 'Qiimo-dhimis', Subtotal: 'Wadarta hore', Total: 'Wadarta', Unpaid: 'Aan la bixin',
  'Amount paid': 'Lacagta la bixiyey', 'Notes (optional)': 'Faallo (ikhtiyaari)', 'Search products': 'Raadi alaab', 'Review and save sale': 'Hubi oo kaydi iibka',
  'Add customer': 'Ku dar macmiil', 'Full name': 'Magaca oo dhan', Address: 'Cinwaanka', Notes: 'Faallo', 'Save customer': 'Kaydi macmiilka',
  'Add debt': 'Ku dar deyn', 'Receive payment': 'Qabo lacag-bixin', Amount: 'Lacagta', Description: 'Sharaxaad', 'Save': 'Kaydi', Cancel: 'Jooji',
  'Add product': 'Ku dar alaab', 'Product name': 'Magaca alaabta', 'Selling price': 'Qiimaha iibka', 'Cost price': 'Qiimaha iibsiga', Unit: 'Halbeeg',
  'Minimum stock': 'Kaydka ugu yar', 'Opening stock': 'Kaydka bilowga', 'Receive stock': 'Ku dar kayd', 'Adjust stock': 'Sax kaydka', Quantity: 'Tirada',
  'Stock history': 'Taariikhda kaydka', 'Sale details': 'Faahfaahinta iibka', Receipt: 'Rasiid', 'Share receipt': 'Wadaag rasiidka', 'Return sale': 'Celi iibka',
  'Search customers': 'Raadi macaamiil', 'Search product': 'Raadi alaab', 'Transaction history': 'Taariikhda dhaqdhaqaaqa', 'Outstanding balance': 'Deynta harsan',
  CASH: 'Lacag Kaash', 'MOBILE MONEY': 'Lacagta moobilka', OTHER: 'Kale', PAID: 'La bixiyey', UNPAID: 'Aan la bixin', PARTIALLY_PAID: 'Qayb la bixiyey',
  // Legal and account deletion (Dec 2026)
  "Something went wrong": "Wax baa khaldamay",
  "Try again. If it keeps happening, contact support.": "Isku day mar kale. Haddii ay sii socoto, la xiriir taageerada.",
  "Privacy policy": "Siyaasadda asturnaanta",
  "Terms of service": "Shuruudaha adeegga",
  "Read the privacy policy": "Akhri siyaasadda asturnaanta",
  "Delete account": "Tirtir akoonka",
  "Delete account?": "Ma tirtiraysaa akoonka?",
  "Request deletion": "Codso tirtirid",
  "Deletion requested": "Tirtirid ayaa la codsaday",
  "Cancel deletion request": "Jooji codsiga tirtirista",
  "Your shop and all of its data will be permanently erased. This cannot be undone.": "Dukaankaaga iyo dhammaan xogtiisa si joogto ah ayaa loo tirtiri doonaa. Tan dib looma celin karo.",
  "Your shop and all of its data will be erased within 30 days. You can keep using the app until then.": "Dukaankaaga iyo xogtiisa oo dhan waxaa la tirtiri doonaa 30 maalmood gudahood. Waad sii isticmaali kartaa app-ka ilaa markaas.",
  "This permanently erases your shop: customers, debts, products, stock, sales, receipts and expenses. Your login stops working.": "Tani waxay si joogto ah u tirtiraysaa dukaankaaga: macaamiisha, deymaha, alaabta, kaydka, iibka, rasiidhada iyo kharashaadka. Gelitaankaagu wuu joogsan doonaa.",
  "We erase everything within 30 days of your request. Export or write down anything you need to keep first.": "Wax walba waxaan tirtirnaa 30 maalmood gudahood codsigaaga kadib. Marka hore qor wixii aad u baahan tahay inaad hayso.",
  "Enter your password to confirm it's you.": "Geli furahaaga si aad u xaqiijiso inay adiga tahay.",
  "Enter your password to confirm.": "Geli furahaaga si aad u xaqiijiso.",
  "Could not send the request": "Codsiga lama diri karin",
  "Could not cancel the request": "Codsiga lama joojin karin",
  // Session and lists (Dec 2026)
  "Can't reach DukaanFlow": "Lama gaari karo DukaanFlow",
  "Check your internet connection and try again.": "Hubi internetkaaga oo isku day mar kale.",
  "Try again": "Isku day mar kale",
  "Load more": "Soo kordhi",
  // Redesign (Dec 2026)
  "Welcome back": "Ku soo dhawoow",
  "sales": "iib",
  "customers": "macaamiil",
  "items": "alaab",
  "Paid now": "La bixiyey hadda",
  "On credit": "Deyn ahaan",
  "See all": "Eeg dhammaan",
  "Add": "Ku dar",
  "Active": "Firfircoon",
  "Cleared": "La dhammeeyey",
  "Has debt": "Deyn leh",
  "Low": "Yar",
  "Out": "Dhammaaday",
  "Voided": "La buriyey",
  "Product": "Alaab",
  "Items": "Alaabta",
  "Returns": "Alaabta la celiyey",
  "No products found.": "Alaab lama helin.",
  "No sales found.": "Iib lama helin.",
  "No stock movements yet.": "Weli dhaqdhaqaaq kayd ma jiro.",
  "No transactions yet.": "Weli dhaqdhaqaaq ma jiro.",
  "Create customer": "Abuur macmiil",
  "Create product": "Abuur alaab",
  "Debt to add": "Deynta lagu darayo",
  "Difference": "Farqiga",
  "Expected stock": "Kaydka la filayo",
  "Remaining": "Inta hartay",
  "Payment method": "Habka lacag-bixinta",
  "Refund method": "Habka lacag-celinta",
  "Cash": "Kaash",
  "Mobile money": "Lacagta moobilka",
  "Other": "Kale",
  "Confirm adjustment": "Xaqiiji hagaajinta",
  "Confirm return": "Xaqiiji celinta",
  "Estimated": "Qiyaas",
  "Financial outcome": "Natiijada lacageed",
  "Return to sellable inventory": "Ku celi kaydka la iibin karo",
  "Available to return:": "Inta la celin karo:",
  "Sale saved": "Iibka waa la kaydiyey",
  "Search and select products to start a sale.": "Raadi oo dooro alaab si aad iib u bilowdo.",
  "View and share receipt": "Eeg oo wadaag rasiidka",
  "Done": "Dhammaad",
  "Refresh": "Cusboonaysii",
  "Temporary password": "Furaha ku meel gaarka ah",
  "Create your private password": "Samee furahaaga sirta ah",
  "For security, the temporary password must be changed before using the app.": "Amni ahaan, furaha ku meel gaarka ah waa in la beddelaa ka hor intaadan isticmaalin app-ka.",
  "At least 8 characters with a letter and a number.": "Ugu yaraan 8 xaraf oo leh xaraf iyo tiro.",
  "Choose the quantity being returned. The server calculates the exact discounted return value.": "Dooro tirada la celinayo. Nidaamka ayaa xisaabiya qiimaha saxda ah ee celinta.",
  "Enter the amount that should reduce this customer's debt. Any remaining approved return value is recorded as an issued refund.": "Geli lacagta laga dhimayo deynta macmiilkan. Qiimaha celinta ee haray waxaa loo diiwaangelinayaa lacag la celiyey.",
  "Contact DukaanFlow support to restore access.": "La xiriir taageerada DukaanFlow si laguu soo celiyo gelitaanka.",
  "Correct the count after a physical check": "Sax tirada kadib tirinta gacanta",
  "Every change to this product's stock": "Isbeddel kasta oo ku yimid kaydka alaabtan",
  "Walk-in customer": "Macmiil socod ah",
  "Uncategorized": "Qayb la’aan",
  "No phone number": "Lambar telefoon ma leh",
  "Debt": "Deyn",
  "Void this sale?": "Ma burinaysaa iibkan?",
  "Inventory and debt records will be reversed.": "Diiwaanka kaydka iyo deynta dib ayaa loo celin doonaa.",
  "Only continue after the paid amount has actually been refunded. Inventory and debt records will be reversed.": "Kaliya sii wad marka lacagta la bixiyey dib loo celiyo. Diiwaanka kaydka iyo deynta dib ayaa loo celin doonaa.",
  "Archive": "Kaydi",
}
const Context = createContext({ language: 'en' as Language, setLanguage: (_value: Language) => {}, t: (value: string) => value })
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, update] = useState<Language>('en')
  useEffect(() => { SecureStore.getItemAsync('dukaan-language').then(value => { if (value === 'so' || value === 'en') update(value) }).catch(console.error) }, [])
  const setLanguage = (value: Language) => { update(value); void SecureStore.setItemAsync('dukaan-language', value).catch(console.error) }
  const t = (value: string): string => {
    if (language !== 'so') return value
    if (words[value]) return words[value]
    const trimmed = value.trim()
    if (words[trimmed]) return value.replace(trimmed, words[trimmed])
    for (const label of ['Receipt', 'Customer', 'Payment', 'Date', 'Subtotal', 'Discount', 'Total', 'Paid', 'Unpaid']) {
      if (value.startsWith(`${label}: `)) return `${words[label] ?? label}: ${value.slice(label.length + 2)}`
    }
    return value
  }
  return <Context.Provider value={{ language, setLanguage, t }}>{children}</Context.Provider>
}
export const useLanguage = () => useContext(Context)
export function Text({ children, ...props }: TextProps) {
  const { t } = useLanguage()
  const translate = (value: ReactNode): ReactNode => typeof value === 'string' ? t(value) : Array.isArray(value) ? value.map(translate) : value
  return <NativeText {...props}>{translate(children)}</NativeText>
}
export function TextInput(props: TextInputProps) {
  const { t } = useLanguage()
  return <NativeTextInput {...props} placeholder={props.placeholder ? t(props.placeholder) : undefined} accessibilityLabel={props.accessibilityLabel ? t(props.accessibilityLabel) : undefined}/>
}
export function useTranslatedAlert() {
  const { t } = useLanguage()
  return { alert: (title: string, message?: string, buttons?: Parameters<typeof NativeAlert.alert>[2]) => NativeAlert.alert(t(title), message ? t(message) : undefined, buttons?.map(button => ({ ...button, text: button.text ? t(button.text) : undefined }))) }
}
