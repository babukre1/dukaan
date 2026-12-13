import { router } from 'expo-router'
import { FolderTree, ReceiptText, Settings, Users, WalletCards, Package } from 'lucide-react-native'
import { IconTile, ListGroup, ListRow, Screen, SectionTitle } from '@/components/ui'

export default function More() {
  return <Screen title="More" back bottomNav={false}>
    <SectionTitle>Expenses</SectionTitle>
    <ListGroup>
      <ListRow leading={<IconTile icon={WalletCards}/>} title="Expenses" subtitle="Expense report" onPress={() => router.push('/expenses')}/>
      <ListRow leading={<IconTile icon={FolderTree}/>} title="Expense categories" onPress={() => router.push('/expenses/categories')}/>
    </ListGroup>
    <SectionTitle>Business overview</SectionTitle>
    <ListGroup>
      <ListRow leading={<IconTile icon={ReceiptText} tone="neutral"/>} title="Sales" onPress={() => router.replace('/sales')}/>
      <ListRow leading={<IconTile icon={Users} tone="neutral"/>} title="Customers" onPress={() => router.replace('/customers')}/>
      <ListRow leading={<IconTile icon={Package} tone="neutral"/>} title="Products" onPress={() => router.replace('/products')}/>
    </ListGroup>
    <SectionTitle>Settings</SectionTitle>
    <ListGroup>
      <ListRow leading={<IconTile icon={Settings} tone="neutral"/>} title="Settings" onPress={() => router.push('/settings')}/>
    </ListGroup>
  </Screen>
}
