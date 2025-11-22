'use client'

import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { dispenseApi, prescriptionsApi, CHEMOTYPES } from '@/lib/api'
import { Package, Search, CheckCircle, XCircle } from 'lucide-react'

export default function DispensePanel() {
  const [patientHash, setPatientHash] = useState('')
  const [selectedBatch, setSelectedBatch] = useState<number | null>(null)
  const [amount, setAmount] = useState(0)
  const [dispenserAddress, setDispenserAddress] = useState('')

  const { data: prescription, refetch: refetchPrescription } = useQuery({
    queryKey: ['prescription', patientHash],
    queryFn: () => prescriptionsApi.get(patientHash),
    enabled: patientHash.length > 10,
  })

  const { data: availableProducts, refetch: refetchProducts } = useQuery({
    queryKey: ['available-products', patientHash],
    queryFn: () => dispenseApi.getAvailable(patientHash),
    enabled: patientHash.length > 10 && !!prescription?.data?.active,
  })

  const { data: history } = useQuery({
    queryKey: ['dispense-history', patientHash],
    queryFn: () => dispenseApi.getHistory(patientHash),
    enabled: patientHash.length > 10,
  })

  const checkMutation = useMutation({
    mutationFn: () => dispenseApi.check(patientHash, selectedBatch!),
  })

  const dispenseMutation = useMutation({
    mutationFn: () => dispenseApi.dispense({
      patientIdHash: patientHash,
      batchId: selectedBatch!,
      amount,
      dispensedBy: dispenserAddress,
    }),
    onSuccess: () => {
      alert('Producto dispensado exitosamente')
      setSelectedBatch(null)
      setAmount(0)
      refetchProducts()
    },
  })

  const handleSearch = () => {
    refetchPrescription()
    refetchProducts()
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Panel de Dispensación</h1>
        <p className="text-gray-600">Entrega de productos a pacientes autorizados</p>
      </div>

      {/* Patient Search */}
      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Buscar Paciente</h2>
        <div className="flex space-x-3">
          <input
            type="text"
            className="input flex-1"
            placeholder="Hash del paciente (0x...)"
            value={patientHash}
            onChange={(e) => setPatientHash(e.target.value)}
          />
          <button onClick={handleSearch} className="btn-primary flex items-center space-x-2">
            <Search className="w-4 h-4" />
            <span>Buscar</span>
          </button>
        </div>

        {prescription?.data && (
          <div className="mt-4 p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium">Receta del Paciente</h3>
                <p className="text-sm text-gray-600 mt-1">
                  Quimiotipo autorizado:{' '}
                  <span className={`chemotype-${prescription.data.chemotypeAllowed}`}>
                    {CHEMOTYPES.find(c => c.value === prescription.data.chemotypeAllowed)?.label}
                  </span>
                </p>
                <p className="text-sm text-gray-500">
                  Válida hasta: {new Date(prescription.data.validUntil).toLocaleDateString()}
                </p>
              </div>
              {prescription.data.active ? (
                <CheckCircle className="w-8 h-8 text-green-500" />
              ) : (
                <XCircle className="w-8 h-8 text-red-500" />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Available Products */}
      {prescription?.data?.active && (
        <div className="card">
          <h2 className="text-lg font-semibold mb-4">
            Productos Disponibles (Tipo {prescription.data.chemotypeAllowed})
          </h2>

          {availableProducts?.data?.length === 0 ? (
            <p className="text-gray-500">No hay productos disponibles del quimiotipo autorizado</p>
          ) : (
            <div className="space-y-3">
              {availableProducts?.data?.map((product: any) => (
                <div
                  key={product.batchId}
                  className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                    selectedBatch === product.batchId
                      ? 'border-cannabis-500 bg-cannabis-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setSelectedBatch(product.batchId)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <Package className="w-6 h-6 text-cannabis-600" />
                      <div>
                        <p className="font-medium">
                          {product.genetic?.name} - Lote #{product.batchId}
                        </p>
                        <p className="text-sm text-gray-500">
                          {product.batchType} |
                          THC: {(product.certification?.thcCertified / 10).toFixed(1)}%
                        </p>
                      </div>
                    </div>
                    <span className="badge-certified">Certificado</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {selectedBatch && (
            <div className="mt-6 p-4 border border-cannabis-200 bg-cannabis-50 rounded-lg">
              <h3 className="font-medium mb-3">Dispensar Lote #{selectedBatch}</h3>
              <div className="space-y-3">
                <div>
                  <label className="label">Dirección del Dispensador</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="0x..."
                    value={dispenserAddress}
                    onChange={(e) => setDispenserAddress(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">Cantidad a Dispensar</label>
                  <input
                    type="number"
                    className="input"
                    placeholder="Cantidad en unidades mínimas"
                    value={amount || ''}
                    onChange={(e) => setAmount(parseInt(e.target.value) || 0)}
                  />
                </div>
                <div className="flex space-x-3">
                  <button
                    onClick={() => checkMutation.mutate()}
                    className="btn-secondary"
                    disabled={checkMutation.isPending}
                  >
                    Verificar
                  </button>
                  <button
                    onClick={() => dispenseMutation.mutate()}
                    className="btn-primary"
                    disabled={dispenseMutation.isPending || !amount || !dispenserAddress}
                  >
                    {dispenseMutation.isPending ? 'Dispensando...' : 'Confirmar Dispensación'}
                  </button>
                </div>
                {checkMutation.data && (
                  <p className={checkMutation.data.data.canDispense ? 'text-green-600' : 'text-red-600'}>
                    {checkMutation.data.data.canDispense
                      ? '✓ Dispensación autorizada'
                      : `✗ ${checkMutation.data.data.reason}`}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Dispensation History */}
      {patientHash && history?.data?.length > 0 && (
        <div className="card">
          <h2 className="text-lg font-semibold mb-4">Historial de Dispensaciones</h2>
          <div className="space-y-3">
            {history.data.map((disp: any) => (
              <div key={disp.id} className="border border-gray-200 rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">
                      {disp.batch?.genetic?.name} - Lote #{disp.batchId}
                    </p>
                    <p className="text-sm text-gray-500">
                      Cantidad: {disp.amount.toString()} |
                      Fecha: {new Date(disp.dispensedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className={`chemotype-${disp.chemotype}`}>
                    Tipo {disp.chemotype}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
