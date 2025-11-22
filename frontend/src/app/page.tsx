'use client'

import Link from 'next/link'
import { Leaf, FlaskConical, FileCheck, Stethoscope, Package, Users } from 'lucide-react'

const panels = [
  {
    title: 'Panel Breeder',
    description: 'Registrar y gestionar genéticas de cannabis',
    href: '/breeder',
    icon: Leaf,
    color: 'bg-green-500',
  },
  {
    title: 'Panel ONG/Productores',
    description: 'Crear y gestionar lotes de productos',
    href: '/ong',
    icon: Package,
    color: 'bg-blue-500',
  },
  {
    title: 'Panel Laboratorio',
    description: 'Registrar análisis cromatográficos',
    href: '/lab',
    icon: FlaskConical,
    color: 'bg-purple-500',
  },
  {
    title: 'Panel Regulador',
    description: 'Aprobar genéticas y certificar lotes',
    href: '/regulator',
    icon: FileCheck,
    color: 'bg-orange-500',
  },
  {
    title: 'Panel Médico',
    description: 'Emitir recetas por quimiotipo',
    href: '/medical',
    icon: Stethoscope,
    color: 'bg-red-500',
  },
  {
    title: 'Panel Dispensación',
    description: 'Dispensar productos a pacientes',
    href: '/dispense',
    icon: Users,
    color: 'bg-teal-500',
  },
]

export default function Home() {
  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          🌿 NoDoWeed
        </h1>
        <p className="text-xl text-gray-600 max-w-2xl mx-auto">
          Sistema de Trazabilidad para Cannabis Medicinal e Industrial
        </p>
        <p className="text-gray-500 mt-2">
          Trazabilidad completa desde semilla hasta producto final
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {panels.map((panel) => (
          <Link key={panel.href} href={panel.href}>
            <div className="card hover:shadow-md transition-shadow cursor-pointer h-full">
              <div className={`${panel.color} w-12 h-12 rounded-lg flex items-center justify-center mb-4`}>
                <panel.icon className="w-6 h-6 text-white" />
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">
                {panel.title}
              </h2>
              <p className="text-gray-600">
                {panel.description}
              </p>
            </div>
          </Link>
        ))}
      </div>

      <div className="card">
        <h2 className="text-xl font-semibold mb-4">Quimiotipos</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-red-50 rounded-lg">
            <span className="chemotype-1">Tipo 1</span>
            <p className="mt-2 text-sm text-gray-600">
              THC Dominante (&gt;0.5% THC, &lt;0.5% CBD)
            </p>
          </div>
          <div className="p-4 bg-purple-50 rounded-lg">
            <span className="chemotype-2">Tipo 2</span>
            <p className="mt-2 text-sm text-gray-600">
              Mixto (THC y CBD balanceados)
            </p>
          </div>
          <div className="p-4 bg-green-50 rounded-lg">
            <span className="chemotype-3">Tipo 3</span>
            <p className="mt-2 text-sm text-gray-600">
              CBD Dominante (&lt;0.5% THC, &gt;0.5% CBD)
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
