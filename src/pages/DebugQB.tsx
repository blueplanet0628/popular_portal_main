import { useState } from 'react'
import { listQuickBooksCustomers, listQuickBooksItems } from '@/lib/quickbooks-management'
import type { QBCustomer, QBItem } from '@/lib/quickbooks-management'

export default function DebugQB() {
  const [customers, setCustomers] = useState<QBCustomer[]>([])
  const [items, setItems] = useState<QBItem[]>([])
  const [loadingCustomers, setLoadingCustomers] = useState(false)
  const [loadingItems, setLoadingItems] = useState(false)
  const [customersError, setCustomersError] = useState('')
  const [itemsError, setItemsError] = useState('')

  const loadCustomers = async () => {
    setLoadingCustomers(true)
    setCustomersError('')
    try {
      const data = await listQuickBooksCustomers()
      setCustomers(data)
    } catch (err) {
      setCustomersError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoadingCustomers(false)
    }
  }

  const loadItems = async () => {
    setLoadingItems(true)
    setItemsError('')
    try {
      const data = await listQuickBooksItems()
      setItems(data)
    } catch (err) {
      setItemsError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoadingItems(false)
    }
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">QB Debug - Get IDs</h1>
      
      <div className="space-y-4">
        <button 
          onClick={loadCustomers}
          disabled={loadingCustomers}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
        >
          {loadingCustomers ? 'Loading...' : 'Load QB Customers'}
        </button>

        {customersError && (
          <div className="p-4 bg-red-100 text-red-700 rounded">
            Error: {customersError}
          </div>
        )}

        {customers.length > 0 && (
          <div>
            <h2 className="text-lg font-semibold mb-2">Customers:</h2>
            <table className="w-full border border-gray-300">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border border-gray-300 p-2 text-left">ID</th>
                  <th className="border border-gray-300 p-2 text-left">Name</th>
                  <th className="border border-gray-300 p-2 text-left">Email</th>
                </tr>
              </thead>
              <tbody>
                {customers.map(c => (
                  <tr key={c.id}>
                    <td className="border border-gray-300 p-2"><code className="bg-gray-200 px-1">{c.id}</code></td>
                    <td className="border border-gray-300 p-2">{c.displayName}</td>
                    <td className="border border-gray-300 p-2">{c.email || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <hr className="my-6" />

        <button 
          onClick={loadItems}
          disabled={loadingItems}
          className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:opacity-50"
        >
          {loadingItems ? 'Loading...' : 'Load QB Items'}
        </button>

        {itemsError && (
          <div className="p-4 bg-red-100 text-red-700 rounded">
            Error: {itemsError}
          </div>
        )}

        {items.length > 0 && (
          <div>
            <h2 className="text-lg font-semibold mb-2">Items:</h2>
            <table className="w-full border border-gray-300">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border border-gray-300 p-2 text-left">ID</th>
                  <th className="border border-gray-300 p-2 text-left">Name</th>
                  <th className="border border-gray-300 p-2 text-left">Type</th>
                </tr>
              </thead>
              <tbody>
                {items.map(i => (
                  <tr key={i.id}>
                    <td className="border border-gray-300 p-2"><code className="bg-gray-200 px-1">{i.id}</code></td>
                    <td className="border border-gray-300 p-2">{i.name}</td>
                    <td className="border border-gray-300 p-2">{i.type}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
