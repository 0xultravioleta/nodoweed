'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Leaf } from 'lucide-react'

const navItems = [
  { href: '/breeder', label: 'Breeder' },
  { href: '/ong', label: 'ONG' },
  { href: '/lab', label: 'Laboratorio' },
  { href: '/regulator', label: 'Regulador' },
  { href: '/medical', label: 'Médico' },
  { href: '/dispense', label: 'Dispensación' },
]

export function Navbar() {
  const pathname = usePathname()

  return (
    <nav className="bg-white border-b border-gray-200">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <Link href="/" className="flex items-center space-x-2">
            <Leaf className="w-8 h-8 text-cannabis-600" />
            <span className="text-xl font-bold text-gray-900">NoDoWeed</span>
          </Link>

          <div className="hidden md:flex items-center space-x-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  pathname === item.href
                    ? 'bg-cannabis-100 text-cannabis-700'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </nav>
  )
}
