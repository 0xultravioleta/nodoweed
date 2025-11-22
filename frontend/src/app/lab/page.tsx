'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { labTestsApi, batchesApi } from '@/lib/api'
import { Plus, FlaskConical } from 'lucide-react'

export default function LabPanel() {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [selectedBatch, setSelectedBatch] = useState<number | null>(null)
  const [formData, setFormData] = useState({
    labAddress: '',
    batchId: 0,
    thcTotal: 0,
    cbdTotal: 0,
    sampleIndex: 1,
    sampleWeight: 100,
    reportHash: '',
  })

  const { data: batches } = useQuery({
    queryKey: ['batches'],
    queryFn: () => batchesApi.list(),
  })

  const { data: tests, isLoading: testsLoading } = useQuery({
    queryKey: ['labtests', selectedBatch],
    queryFn: () => selectedBatch ? labTestsApi.getByBatch(selectedBatch) : null,
    enabled: !!selectedBatch,
  })

  const { data: stats } = useQuery({
    queryKey: ['labtests-stats', selectedBatch],
    queryFn: () => selectedBatch ? labTestsApi.getStats(selectedBatch) : null,
    enabled: !!selectedBatch,
  })

  const createMutation = useMutation({
    mutationFn: labTestsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['labtests'] })
      queryClient.invalidateQueries({ queryKey: ['labtests-stats'] })
      setShowForm(false)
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
          <h1 className="text-2xl font-bold text-gray-900">Panel Laboratorio</h1>
          <p className="text-gray-600">Registro de análisis cromatográficos</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="btn-primary flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo Test</span>
        </button>
      </div>

      {showForm && (
        <div className="card">
          <h2 className="text-lg font-semibold mb-4">Registrar Análisis Cromatográfico</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Dirección del Laboratorio</label>
              <input
                type="text"
                className="input"
                placeholder="0x..."
                value={formData.labAddress}
                onChange={(e) => setFormData({ ...formData, labAddress: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label">Lote a Analizar</label>
              <select
                className="input"
                value={formData.batchId}
                onChange={(e) => setFormData({ ...formData, batchId: parseInt(e.target.value) })}
                required
              >
                <option value={0}>Seleccionar lote...</option>
                {batches?.data?.map((b: any) => (
                  <option key={b.batchId} value={b.batchId}>
                    #{b.batchId} - {b.genetic?.name} ({b.batchType})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">THC Total (× 10, ej: 180 = 18.0%)</label>
                <input
                  type="number"
                  className="input"
                  placeholder="180"
                  value={formData.thcTotal || ''}
                  onChange={(e) => setFormData({ ...formData, thcTotal: parseInt(e.target.value) || 0 })}
                  required
                />
              </div>
              <div>
                <label className="label">CBD Total (× 10, ej: 50 = 5.0%)</label>
                <input
                  type="number"
                  className="input"
                  placeholder="50"
                  value={formData.cbdTotal || ''}
                  onChange={(e) => setFormData({ ...formData, cbdTotal: parseInt(e.target.value) || 0 })}
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Índice de Muestra (1, 2 o 3)</label>
                <select
                  className="input"
                  value={formData.sampleIndex}
                  onChange={(e) => setFormData({ ...formData, sampleIndex: parseInt(e.target.value) })}
                >
                  <option value={1}>Muestra 1</option>
                  <option value={2}>Muestra 2</option>
                  <option value={3}>Muestra 3</option>
                </select>
              </div>
              <div>
                <label className="label">Peso Muestra (g × 100)</label>
                <input
                  type="number"
                  className="input"
                  placeholder="100 = 1g"
                  value={formData.sampleWeight || ''}
                  onChange={(e) => setFormData({ ...formData, sampleWeight: parseInt(e.target.value) || 0 })}
                />
              </div>
            </div>
            <div>
              <label className="label">Hash Reporte (IPFS)</label>
              <input
                type="text"
                className="input"
                placeholder="Referencia al informe completo"
                value={formData.reportHash}
                onChange={(e) => setFormData({ ...formData, reportHash: e.target.value })}
              />
            </div>
            <div className="flex space-x-3">
              <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Registrando...' : 'Registrar Test'}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Consultar Tests por Lote</h2>
        <select
          className="input max-w-md"
          value={selectedBatch || ''}
          onChange={(e) => setSelectedBatch(parseInt(e.target.value) || null)}
        >
          <option value="">Seleccionar lote...</option>
          {batches?.data?.map((b: any) => (
            <option key={b.batchId} value={b.batchId}>
              #{b.batchId} - {b.genetic?.name}
            </option>
          ))}
        </select>

        {selectedBatch && stats?.data && (
          <div className="mt-4 p-4 bg-gray-50 rounded-lg">
            <h3 className="font-medium mb-2">Estadísticas THC del Lote #{selectedBatch}</h3>
            <div className="grid grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-gray-500">Mínimo:</span>
                <span className="ml-2 font-medium">{(stats.data.min / 10).toFixed(1)}%</span>
              </div>
              <div>
                <span className="text-gray-500">Máximo:</span>
                <span className="ml-2 font-medium">{(stats.data.max / 10).toFixed(1)}%</span>
              </div>
              <div>
                <span className="text-gray-500">Promedio:</span>
                <span className="ml-2 font-medium">{(stats.data.avg / 10).toFixed(1)}%</span>
              </div>
              <div>
                <span className="text-gray-500">Tests:</span>
                <span className="ml-2 font-medium">{stats.data.count}</span>
              </div>
            </div>
          </div>
        )}

        {selectedBatch && testsLoading && <p className="text-gray-500 mt-4">Cargando tests...</p>}

        {selectedBatch && tests?.data?.length > 0 && (
          <div className="mt-4 space-y-3">
            {tests.data.map((test: any) => (
              <div key={test.id} className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <FlaskConical className="w-6 h-6 text-purple-600" />
                    <div>
                      <p className="font-medium">Muestra {test.sampleIndex}</p>
                      <p className="text-sm text-gray-500">Test #{test.testId}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">THC: {(test.thcTotal / 10).toFixed(1)}%</p>
                    <p className="text-sm text-gray-500">CBD: {(test.cbdTotal / 10).toFixed(1)}%</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
