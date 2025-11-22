'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { geneticsApi, CHEMOTYPES } from '@/lib/api'
import { Plus, Leaf } from 'lucide-react'

export default function BreederPanel() {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    chemotype: 1,
    countryCode: 'AR',
    inaseCertHash: '',
    breederAddress: '',
  })

  const { data: genetics, isLoading } = useQuery({
    queryKey: ['genetics'],
    queryFn: () => geneticsApi.list(),
  })

  const createMutation = useMutation({
    mutationFn: geneticsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['genetics'] })
      setShowForm(false)
      setFormData({ name: '', chemotype: 1, countryCode: 'AR', inaseCertHash: '', breederAddress: '' })
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    createMutation.mutate(formData)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Panel Breeder</h1>
          <p className="text-gray-600">Gestión de genéticas de cannabis</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="btn-primary flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva Genética</span>
        </button>
      </div>

      {showForm && (
        <div className="card">
          <h2 className="text-lg font-semibold mb-4">Registrar Nueva Genética</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Dirección del Breeder</label>
              <input
                type="text"
                className="input"
                placeholder="0x..."
                value={formData.breederAddress}
                onChange={(e) => setFormData({ ...formData, breederAddress: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label">Nombre de la Genética</label>
              <input
                type="text"
                className="input"
                placeholder="ej: Charlotte's Web"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label">Quimiotipo</label>
              <select
                className="input"
                value={formData.chemotype}
                onChange={(e) => setFormData({ ...formData, chemotype: parseInt(e.target.value) })}
              >
                {CHEMOTYPES.map((ct) => (
                  <option key={ct.value} value={ct.value}>{ct.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Código de País</label>
              <input
                type="text"
                className="input"
                placeholder="AR"
                value={formData.countryCode}
                onChange={(e) => setFormData({ ...formData, countryCode: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label">Hash Certificado INASE (opcional)</label>
              <input
                type="text"
                className="input"
                placeholder="IPFS hash o referencia"
                value={formData.inaseCertHash}
                onChange={(e) => setFormData({ ...formData, inaseCertHash: e.target.value })}
              />
            </div>
            <div className="flex space-x-3">
              <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Registrando...' : 'Registrar Genética'}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Mis Genéticas</h2>
        {isLoading ? (
          <p className="text-gray-500">Cargando...</p>
        ) : (
          <div className="space-y-4">
            {genetics?.data?.length === 0 ? (
              <p className="text-gray-500">No hay genéticas registradas</p>
            ) : (
              genetics?.data?.map((genetic: any) => (
                <div key={genetic.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <Leaf className="w-8 h-8 text-cannabis-600" />
                      <div>
                        <h3 className="font-medium text-gray-900">{genetic.name}</h3>
                        <p className="text-sm text-gray-500">ID: {genetic.geneticId?.slice(0, 10)}...</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`chemotype-${genetic.chemotype}`}>
                        Tipo {genetic.chemotype}
                      </span>
                      <span className={`badge-${genetic.status?.toLowerCase()}`}>
                        {genetic.status}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  )
}
