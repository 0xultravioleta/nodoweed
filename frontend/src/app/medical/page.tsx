'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { prescriptionsApi, CHEMOTYPES } from '@/lib/api'
import { Stethoscope, Search } from 'lucide-react'

export default function MedicalPanel() {
  const [showForm, setShowForm] = useState(false)
  const [searchHash, setSearchHash] = useState('')
  const [searchResult, setSearchResult] = useState<any>(null)

  const [formData, setFormData] = useState({
    patientId: '',
    salt: 'ong-salt-2024',
    chemotypeAllowed: 3,
    validFrom: new Date().toISOString().split('T')[0],
    validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    issuedBy: '',
  })

  const createMutation = useMutation({
    mutationFn: prescriptionsApi.create,
    onSuccess: (data) => {
      alert(`Receta emitida. Hash del paciente: ${data.data.patientIdHash}`)
      setShowForm(false)
    },
  })

  const searchMutation = useMutation({
    mutationFn: (hash: string) => prescriptionsApi.get(hash),
    onSuccess: (data) => setSearchResult(data.data),
    onError: () => setSearchResult(null),
  })

  const revokeMutation = useMutation({
    mutationFn: prescriptionsApi.revoke,
    onSuccess: () => {
      searchMutation.mutate(searchHash)
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    createMutation.mutate({
      ...formData,
      validFrom: new Date(formData.validFrom).toISOString(),
      validUntil: new Date(formData.validUntil).toISOString(),
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Panel Médico</h1>
          <p className="text-gray-600">Emisión de recetas por quimiotipo</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="btn-primary flex items-center space-x-2"
        >
          <Stethoscope className="w-4 h-4" />
          <span>Nueva Receta</span>
        </button>
      </div>

      {showForm && (
        <div className="card">
          <h2 className="text-lg font-semibold mb-4">Emitir Nueva Receta</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Dirección del Médico</label>
              <input
                type="text"
                className="input"
                placeholder="0x..."
                value={formData.issuedBy}
                onChange={(e) => setFormData({ ...formData, issuedBy: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label">ID del Paciente (será hasheado)</label>
              <input
                type="text"
                className="input"
                placeholder="DNI o identificador único"
                value={formData.patientId}
                onChange={(e) => setFormData({ ...formData, patientId: e.target.value })}
                required
              />
              <p className="text-xs text-gray-500 mt-1">
                Este ID será hasheado con un salt para proteger la privacidad del paciente
              </p>
            </div>
            <div>
              <label className="label">Quimiotipo Autorizado</label>
              <select
                className="input"
                value={formData.chemotypeAllowed}
                onChange={(e) => setFormData({ ...formData, chemotypeAllowed: parseInt(e.target.value) })}
              >
                {CHEMOTYPES.map((ct) => (
                  <option key={ct.value} value={ct.value}>{ct.label}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Válida Desde</label>
                <input
                  type="date"
                  className="input"
                  value={formData.validFrom}
                  onChange={(e) => setFormData({ ...formData, validFrom: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label">Válida Hasta</label>
                <input
                  type="date"
                  className="input"
                  value={formData.validUntil}
                  onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="flex space-x-3">
              <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Emitiendo...' : 'Emitir Receta'}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Buscar Receta</h2>
        <div className="flex space-x-3">
          <input
            type="text"
            className="input flex-1"
            placeholder="Hash del paciente (0x...)"
            value={searchHash}
            onChange={(e) => setSearchHash(e.target.value)}
          />
          <button
            onClick={() => searchMutation.mutate(searchHash)}
            disabled={!searchHash || searchMutation.isPending}
            className="btn-primary flex items-center space-x-2"
          >
            <Search className="w-4 h-4" />
            <span>Buscar</span>
          </button>
        </div>

        {searchResult && (
          <div className="mt-4 border border-gray-200 rounded-lg p-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-medium text-gray-900">Receta Encontrada</h3>
                <div className="mt-2 space-y-1 text-sm">
                  <p>
                    <span className="text-gray-500">Quimiotipo Autorizado:</span>{' '}
                    <span className={`chemotype-${searchResult.chemotypeAllowed}`}>
                      Tipo {searchResult.chemotypeAllowed}
                    </span>
                  </p>
                  <p>
                    <span className="text-gray-500">Válida desde:</span>{' '}
                    {new Date(searchResult.validFrom).toLocaleDateString()}
                  </p>
                  <p>
                    <span className="text-gray-500">Válida hasta:</span>{' '}
                    {new Date(searchResult.validUntil).toLocaleDateString()}
                  </p>
                  <p>
                    <span className="text-gray-500">Estado:</span>{' '}
                    <span className={searchResult.active ? 'text-green-600' : 'text-red-600'}>
                      {searchResult.active ? 'Activa' : 'Revocada'}
                    </span>
                  </p>
                </div>
              </div>
              {searchResult.active && (
                <button
                  onClick={() => revokeMutation.mutate(searchHash)}
                  disabled={revokeMutation.isPending}
                  className="px-3 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg text-sm transition-colors"
                >
                  Revocar
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="card bg-blue-50 border-blue-200">
        <h3 className="font-medium text-blue-900 mb-2">Guía de Quimiotipos</h3>
        <ul className="text-sm text-blue-800 space-y-1">
          <li><strong>Tipo 1 (THC):</strong> Para dolor crónico severo, espasticidad</li>
          <li><strong>Tipo 2 (Mixto):</strong> Equilibrio terapéutico, ansiedad moderada</li>
          <li><strong>Tipo 3 (CBD):</strong> Epilepsia refractaria, inflamación, ansiedad sin efectos psicoactivos</li>
        </ul>
      </div>
    </div>
  )
}
