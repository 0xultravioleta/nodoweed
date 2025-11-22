'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { geneticsApi, batchesApi, certificationsApi, labTestsApi } from '@/lib/api'
import { Check, X, FileCheck } from 'lucide-react'

export default function RegulatorPanel() {
  const queryClient = useQueryClient()

  const { data: pendingGenetics } = useQuery({
    queryKey: ['genetics', 'pending'],
    queryFn: () => geneticsApi.list({ status: 'PENDING' }),
  })

  const { data: batches } = useQuery({
    queryKey: ['batches'],
    queryFn: () => batchesApi.list(),
  })

  const approveMutation = useMutation({
    mutationFn: geneticsApi.approve,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['genetics'] }),
  })

  const rejectMutation = useMutation({
    mutationFn: geneticsApi.reject,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['genetics'] }),
  })

  const certifyMutation = useMutation({
    mutationFn: (data: { batchId: number; notes?: string }) =>
      certificationsApi.certify(data.batchId, data.notes),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['batches'] }),
  })

  // Filter batches ready for certification (2+ tests, not yet certified)
  const batchesReadyForCert = batches?.data?.filter((b: any) =>
    b.labTests?.length >= 2 && !b.certification
  ) || []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Panel Regulador</h1>
        <p className="text-gray-600">Aprobación de genéticas y certificación de lotes</p>
      </div>

      {/* Pending Genetics */}
      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Genéticas Pendientes de Aprobación</h2>
        {pendingGenetics?.data?.length === 0 ? (
          <p className="text-gray-500">No hay genéticas pendientes</p>
        ) : (
          <div className="space-y-4">
            {pendingGenetics?.data?.map((genetic: any) => (
              <div key={genetic.id} className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-gray-900">{genetic.name}</h3>
                    <p className="text-sm text-gray-500">
                      Breeder: {genetic.breederAddress?.slice(0, 10)}... |
                      País: {genetic.countryCode} |
                      <span className={`ml-1 chemotype-${genetic.chemotype}`}>
                        Tipo {genetic.chemotype}
                      </span>
                    </p>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => approveMutation.mutate(genetic.geneticId)}
                      disabled={approveMutation.isPending}
                      className="p-2 bg-green-100 hover:bg-green-200 text-green-700 rounded-lg transition-colors"
                      title="Aprobar"
                    >
                      <Check className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => rejectMutation.mutate(genetic.geneticId)}
                      disabled={rejectMutation.isPending}
                      className="p-2 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg transition-colors"
                      title="Rechazar"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Batches Ready for Certification */}
      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Lotes Listos para Certificar</h2>
        <p className="text-sm text-gray-500 mb-4">
          Lotes con 2+ análisis cromatográficos pendientes de certificación
        </p>
        {batchesReadyForCert.length === 0 ? (
          <p className="text-gray-500">No hay lotes listos para certificar</p>
        ) : (
          <div className="space-y-4">
            {batchesReadyForCert.map((batch: any) => (
              <BatchCertCard
                key={batch.batchId}
                batch={batch}
                onCertify={(notes) => certifyMutation.mutate({ batchId: batch.batchId, notes })}
                isPending={certifyMutation.isPending}
              />
            ))}
          </div>
        )}
      </div>

      {/* All Certifications */}
      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Certificaciones Emitidas</h2>
        <div className="space-y-3">
          {batches?.data?.filter((b: any) => b.certification).map((batch: any) => (
            <div key={batch.batchId} className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium">Lote #{batch.batchId} - {batch.genetic?.name}</h3>
                  <p className="text-sm text-gray-500">
                    THC Certificado: {(batch.certification.thcCertified / 10).toFixed(1)}% |
                    Tests: {batch.certification.testCount}
                  </p>
                </div>
                <span className={`badge-${batch.certification.status?.toLowerCase()}`}>
                  {batch.certification.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function BatchCertCard({ batch, onCertify, isPending }: {
  batch: any
  onCertify: (notes?: string) => void
  isPending: boolean
}) {
  const { data: stats } = useQuery({
    queryKey: ['labtests-stats', batch.batchId],
    queryFn: () => labTestsApi.getStats(batch.batchId),
  })

  const delta = stats?.data ? (stats.data.max - stats.data.min) / 10 : 0
  const isConsistent = delta <= 1.0 // 1% max delta

  return (
    <div className="border border-gray-200 rounded-lg p-4">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-medium text-gray-900">
            Lote #{batch.batchId} - {batch.genetic?.name}
          </h3>
          <p className="text-sm text-gray-500">
            <span className={`chemotype-${batch.genetic?.chemotype}`}>
              Tipo {batch.genetic?.chemotype}
            </span>
            {' | '}Tests: {batch.labTests?.length}
          </p>
          {stats?.data && (
            <div className="mt-2 text-sm">
              <p>
                THC: {(stats.data.min / 10).toFixed(1)}% - {(stats.data.max / 10).toFixed(1)}%
                (Δ {delta.toFixed(1)}%)
              </p>
              <p className={isConsistent ? 'text-green-600' : 'text-red-600'}>
                {isConsistent ? '✓ Consistente' : '✗ Varianza alta'}
              </p>
            </div>
          )}
        </div>
        <button
          onClick={() => onCertify()}
          disabled={isPending}
          className="btn-primary flex items-center space-x-2"
        >
          <FileCheck className="w-4 h-4" />
          <span>Certificar</span>
        </button>
      </div>
    </div>
  )
}
