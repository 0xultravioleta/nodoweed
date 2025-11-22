import axios from 'axios'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Genetics API
export const geneticsApi = {
  list: (params?: { status?: string; chemotype?: number }) =>
    api.get('/genetics', { params }),

  get: (geneticId: string) =>
    api.get(`/genetics/${geneticId}`),

  create: (data: {
    breederAddress: string
    name: string
    chemotype: number
    countryCode: string
    inaseCertHash?: string
  }) => api.post('/genetics', data),

  approve: (geneticId: string) =>
    api.patch(`/genetics/${geneticId}/approve`),

  reject: (geneticId: string) =>
    api.patch(`/genetics/${geneticId}/reject`),
}

// Batches API
export const batchesApi = {
  list: (params?: { geneticId?: string; batchType?: string }) =>
    api.get('/batches', { params }),

  get: (batchId: number) =>
    api.get(`/batches/${batchId}`),

  create: (data: {
    creatorAddress: string
    batchType: number
    geneticId: string
    metadataHash?: string
    amount: number
    parentBatchId?: number
    weightGrams?: number
  }) => api.post('/batches', data),
}

// Lab Tests API
export const labTestsApi = {
  getByBatch: (batchId: number) =>
    api.get(`/labtests/batch/${batchId}`),

  getStats: (batchId: number) =>
    api.get(`/labtests/batch/${batchId}/stats`),

  create: (data: {
    labAddress: string
    batchId: number
    reportHash?: string
    thcTotal: number
    cbdTotal: number
    sampleIndex: number
    sampleWeight?: number
  }) => api.post('/labtests', data),
}

// Certifications API
export const certificationsApi = {
  list: () => api.get('/certifications'),

  get: (batchId: number) =>
    api.get(`/certifications/${batchId}`),

  certify: (batchId: number, notes?: string) =>
    api.post(`/certifications/${batchId}`, { notes }),
}

// Prescriptions API
export const prescriptionsApi = {
  get: (patientIdHash: string) =>
    api.get(`/prescriptions/${patientIdHash}`),

  create: (data: {
    patientId: string
    salt?: string
    chemotypeAllowed: number
    validFrom: string
    validUntil: string
    issuedBy: string
  }) => api.post('/prescriptions', data),

  revoke: (patientIdHash: string) =>
    api.patch(`/prescriptions/${patientIdHash}/revoke`),

  checkAccess: (patientIdHash: string, chemotype: number) =>
    api.get(`/prescriptions/${patientIdHash}/check-access`, { params: { chemotype } }),
}

// Dispense API
export const dispenseApi = {
  dispense: (data: {
    patientIdHash: string
    batchId: number
    amount: number
    dispensedBy: string
    metadataHash?: string
  }) => api.post('/dispense', data),

  check: (patientIdHash: string, batchId: number) =>
    api.get('/dispense/check', { params: { patientIdHash, batchId } }),

  getAvailable: (patientIdHash: string) =>
    api.get(`/dispense/available/${patientIdHash}`),

  getHistory: (patientIdHash: string) =>
    api.get(`/dispense/history/${patientIdHash}`),
}

// Batch types helper
export const BATCH_TYPES = [
  { value: 0, label: 'Semillas' },
  { value: 1, label: 'Clones' },
  { value: 2, label: 'Cultivo' },
  { value: 3, label: 'Cosecha' },
  { value: 4, label: 'Inflorescencias' },
  { value: 5, label: 'Extracto VHO' },
  { value: 6, label: 'Extracto RCO/RSO' },
  { value: 7, label: 'Resina' },
  { value: 8, label: 'Aceite Crudo' },
  { value: 9, label: 'Destilado' },
  { value: 10, label: 'Aislado' },
  { value: 11, label: 'Producto Medicinal' },
  { value: 12, label: 'Producto Industrial' },
]

export const CHEMOTYPES = [
  { value: 1, label: 'Tipo 1 (THC)', className: 'chemotype-1' },
  { value: 2, label: 'Tipo 2 (Mixto)', className: 'chemotype-2' },
  { value: 3, label: 'Tipo 3 (CBD)', className: 'chemotype-3' },
]
