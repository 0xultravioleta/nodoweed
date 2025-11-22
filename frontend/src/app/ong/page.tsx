'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { batchesApi, geneticsApi, BATCH_TYPES } from '@/lib/api'
import { Plus, Package } from 'lucide-react'

export default function OngPanel() {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState({
    creatorAddress: '',
    batchType: 4,
    geneticId: '',
    amount: 0,
    weightGrams: 0,
    parentBatchId: 0,
  })

  const { data: batches, isLoading } = useQuery({
    queryKey: ['batches'],
    queryFn: () => batchesApi.list(),
  })

  const { data: genetics } = useQuery({
    queryKey: ['genetics', 'approved'],
    queryFn: () => geneticsApi.list({ status: 'APPROVED' }),
  })

  const createMutation = useMutation({
    mutationFn: batchesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['batches'] })
      setShowForm(false)
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    createMutation.mutate({
      ...formData,
      parentBatchId: formData.parentBatchId || undefined,
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Panel ONG / Productores</h1>
          <p className="text-gray-600">Gestión de lotes de cannabis</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="btn-primary flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo Lote</span>
        </button>
      </div>

      {showForm && (
        <div className="card">
          <h2 className="text-lg font-semibold mb-4">Crear Nuevo Lote</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Dirección del Creador</label>
              <input
                type="text"
                className="input"
                placeholder="0x..."
                value={formData.creatorAddress}
                onChange={(e) => setFormData({ ...formData, creatorAddress: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label">Genética</label>
              <select
                className="input"
                value={formData.geneticId}
                onChange={(e) => setFormData({ ...formData, geneticId: e.target.value })}
                required
              >
                <option value="">Seleccionar genética...</option>
                {genetics?.data?.map((g: any) => (
                  <option key={g.geneticId} value={g.geneticId}>
                    {g.name} (Tipo {g.chemotype})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Tipo de Lote</label>
              <select
                className="input"
                value={formData.batchType}
                onChange={(e) => setFormData({ ...formData, batchType: parseInt(e.target.value) })}
              >
                {BATCH_TYPES.map((bt) => (
                  <option key={bt.value} value={bt.value}>{bt.label}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Cantidad (unidades mínimas)</label>
                <input
                  type="number"
                  className="input"
                  placeholder="ej: 500000 (500g en mg)"
                  value={formData.amount || ''}
                  onChange={(e) => setFormData({ ...formData, amount: parseInt(e.target.value) || 0 })}
                  required
                />
              </div>
              <div>
                <label className="label">Peso en gramos (opcional)</label>
                <input
                  type="number"
                  className="input"
                  placeholder="ej: 500"
                  value={formData.weightGrams || ''}
                  onChange={(e) => setFormData({ ...formData, weightGrams: parseFloat(e.target.value) || 0 })}
                />
              </div>
            </div>
            <div>
              <label className="label">ID Lote Padre (opcional)</label>
              <input
                type="number"
                className="input"
                placeholder="Para derivados de otro lote"
                value={formData.parentBatchId || ''}
                onChange={(e) => setFormData({ ...formData, parentBatchId: parseInt(e.target.value) || 0 })}
              />
            </div>
            <div className="flex space-x-3">
              <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Creando...' : 'Crear Lote'}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Lotes Registrados</h2>
        {isLoading ? (
          <p className="text-gray-500">Cargando...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-gray-500 border-b">
                  <th className="pb-3 font-medium">ID</th>
                  <th className="pb-3 font-medium">Tipo</th>
                  <th className="pb-3 font-medium">Genética</th>
                  <th className="pb-3 font-medium">Quimiotipo</th>
                  <th className="pb-3 font-medium">Certificación</th>
                </tr>
              </thead>
              <tbody>
                {batches?.data?.map((batch: any) => (
                  <tr key={batch.id} className="border-b last:border-0">
                    <td className="py-3 font-mono text-sm">#{batch.batchId}</td>
                    <td className="py-3">{BATCH_TYPES.find(t => t.label === batch.batchType?.replace(/_/g, ' '))?.label || batch.batchType}</td>
                    <td className="py-3">{batch.genetic?.name}</td>
                    <td className="py-3">
                      <span className={`chemotype-${batch.genetic?.chemotype}`}>
                        Tipo {batch.genetic?.chemotype}
                      </span>
                    </td>
                    <td className="py-3">
                      {batch.certification ? (
                        <span className={`badge-${batch.certification.status?.toLowerCase()}`}>
                          {batch.certification.status}
                        </span>
                      ) : (
                        <span className="text-gray-400">Pendiente</span>
                      )}
                    </td>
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
