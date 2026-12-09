// Datos simulados para la aplicación de gestión de terrenos (AppTerrenos)

export interface MockProject {
  id: string;
  title: string;
  location: string;
  description: string;
  totalLots: number;
  soldLots: number;
  reservedLots: number;
  availableLots: number;
  priceRange: string;
  image: string;
  autocadMap: {
    blocks: string[];
    totalArea: string;
  };
}

export const mockProjects: MockProject[] = [
  {
    id: 'p1',
    title: 'Portal del Sol',
    location: 'Cieneguilla, Lima',
    description: 'Exclusivo condominio campestre con sol todo el año, seguridad 24/7 y áreas comunes premium.',
    totalLots: 120,
    soldLots: 85,
    reservedLots: 15,
    availableLots: 20,
    priceRange: '$35,000 - $68,000',
    image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=80',
    autocadMap: {
      blocks: ['A', 'B', 'C'],
      totalArea: '45,000 m²'
    }
  },
  {
    id: 'p2',
    title: 'Praderas del Viento',
    location: 'Chaclacayo, Lima',
    description: 'Lotes residenciales listos para construir, rodeados de naturaleza con vista panorámica al valle.',
    totalLots: 80,
    soldLots: 42,
    reservedLots: 8,
    availableLots: 30,
    priceRange: '$28,000 - $52,000',
    image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=600&q=80',
    autocadMap: {
      blocks: ['A', 'B'],
      totalArea: '28,000 m²'
    }
  },
  {
    id: 'p3',
    title: 'Bosques Verdes',
    location: 'Oxapampa, Pasco',
    description: 'Lotes ecológicos en la selva central, ideales para cabañas de campo con servicios eco-amigables.',
    totalLots: 50,
    soldLots: 15,
    reservedLots: 5,
    availableLots: 30,
    priceRange: '$20,000 - $40,000',
    image: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=600&q=80',
    autocadMap: {
      blocks: ['A', 'B', 'C', 'D'],
      totalArea: '35,000 m²'
    }
  }
];

export interface MockManzana {
  id: string;
  projectId: string;
  name: string;
  totalLots: number;
}

export const mockManzanas: MockManzana[] = [
  { id: 'm-A', projectId: 'p1', name: 'Manzana A', totalLots: 40 },
  { id: 'm-B', projectId: 'p1', name: 'Manzana B', totalLots: 40 },
  { id: 'm-C', projectId: 'p1', name: 'Manzana C', totalLots: 40 },
  { id: 'm-p2-A', projectId: 'p2', name: 'Manzana A', totalLots: 40 },
  { id: 'm-p2-B', projectId: 'p2', name: 'Manzana B', totalLots: 40 }
];

export interface MockLot {
  id: string;
  projectId: string;
  blockId: string;
  number: string;
  area: number;
  price: number;
  status: 'Disponible' | 'Reservado' | 'Vendido';
  x: number;
  y: number;
  services: {
    water: boolean;
    light: boolean;
    sewer: boolean;
    internet: boolean;
  };
}

export const mockLots: MockLot[] = [
  // Lotes Proyecto 1, Manzana A
  { id: 'l1', projectId: 'p1', blockId: 'm-A', number: '101', area: 120, price: 36000, status: 'Disponible', x: 50, y: 80, services: { water: true, light: true, sewer: true, internet: true } },
  { id: 'l2', projectId: 'p1', blockId: 'm-A', number: '102', area: 120, price: 36000, status: 'Vendido', x: 120, y: 80, services: { water: true, light: true, sewer: true, internet: false } },
  { id: 'l3', projectId: 'p1', blockId: 'm-A', number: '103', area: 150, price: 45000, status: 'Reservado', x: 190, y: 80, services: { water: true, light: true, sewer: true, internet: true } },
  { id: 'l4', projectId: 'p1', blockId: 'm-A', number: '104', area: 150, price: 45000, status: 'Disponible', x: 260, y: 80, services: { water: true, light: true, sewer: true, internet: true } },
  { id: 'l5', projectId: 'p1', blockId: 'm-A', number: '105', area: 200, price: 60000, status: 'Disponible', x: 330, y: 80, services: { water: true, light: true, sewer: true, internet: true } },

  // Lotes Proyecto 1, Manzana B
  { id: 'l6', projectId: 'p1', blockId: 'm-B', number: '201', area: 120, price: 38000, status: 'Vendido', x: 50, y: 160, services: { water: true, light: true, sewer: true, internet: false } },
  { id: 'l7', projectId: 'p1', blockId: 'm-B', number: '202', area: 120, price: 38000, status: 'Disponible', x: 120, y: 160, services: { water: true, light: true, sewer: true, internet: true } },
  { id: 'l8', projectId: 'p1', blockId: 'm-B', number: '203', area: 130, price: 41000, status: 'Reservado', x: 190, y: 160, services: { water: true, light: true, sewer: true, internet: true } },
  { id: 'l9', projectId: 'p1', blockId: 'm-B', number: '204', area: 130, price: 41000, status: 'Disponible', x: 260, y: 160, services: { water: true, light: true, sewer: true, internet: true } },
  
  // Lotes Proyecto 2, Manzana A
  { id: 'l10', projectId: 'p2', blockId: 'm-p2-A', number: '101', area: 160, price: 32000, status: 'Disponible', x: 50, y: 100, services: { water: true, light: true, sewer: false, internet: false } },
  { id: 'l11', projectId: 'p2', blockId: 'm-p2-A', number: '102', area: 180, price: 36000, status: 'Vendido', x: 130, y: 100, services: { water: true, light: true, sewer: true, internet: false } },
  { id: 'l12', projectId: 'p2', blockId: 'm-p2-A', number: '103', area: 200, price: 40000, status: 'Disponible', x: 210, y: 100, services: { water: true, light: true, sewer: true, internet: true } }
];

export interface MockClient {
  id: string;
  name: string;
  phone: string;
  email: string;
  projectInterested: string;
  lotInterested: string;
  status: string;
}

export const mockClients: MockClient[] = [
  { id: 'c1', name: 'Carlos Mendoza', phone: '+51 987 654 321', email: 'carlos.m@gmail.com', projectInterested: 'p1', lotInterested: '103', status: 'Interesado' },
  { id: 'c2', name: 'Ana Sofía Torres', phone: '+51 912 345 678', email: 'ana.torres@hotmail.com', projectInterested: 'p1', lotInterested: '102', status: 'Activo' },
  { id: 'c3', name: 'Ricardo Guerrero', phone: '+51 955 888 777', email: 'rguerrero@outlook.com', projectInterested: 'p2', lotInterested: '102', status: 'Por Firmar' },
  { id: 'c4', name: 'María Elena Prado', phone: '+51 944 123 456', email: 'maria.prado@gmail.com', projectInterested: 'p3', lotInterested: 'N/A', status: 'Nuevo' }
];

export interface MockAdvisor {
  id: string;
  name: string;
  phone: string;
  email: string;
  salesCount: number;
  rating: number;
  active: boolean;
}

export const mockAdvisors: MockAdvisor[] = [
  { id: 'a1', name: 'Elvis del Aguila', phone: '+51 999 111 222', email: 'elvis.advisor@appterrenos.com', salesCount: 18, rating: 4.9, active: true },
  { id: 'a2', name: 'Lucía Fernández', phone: '+51 988 222 333', email: 'lucia.f@appterrenos.com', salesCount: 12, rating: 4.7, active: true },
  { id: 'a3', name: 'Roberto Valdivia', phone: '+51 977 333 444', email: 'roberto.v@appterrenos.com', salesCount: 8, rating: 4.5, active: false }
];

export interface MockPayment {
  id: string;
  clientId: string;
  clientName: string;
  lotNumber: string;
  amount: number;
  date: string;
  method: string;
  concept: string;
}

export const mockPayments: MockPayment[] = [
  { id: 'pay1', clientId: 'c2', clientName: 'Ana Sofía Torres', lotNumber: '102', amount: 15000, date: '2026-08-10', method: 'Transferencia', concept: 'Cuota Inicial' },
  { id: 'pay2', clientId: 'c2', clientName: 'Ana Sofía Torres', lotNumber: '102', amount: 1200, date: '2026-08-20', method: 'Tarjeta de Crédito', concept: 'Cuota 01' },
  { id: 'pay3', clientId: 'c3', clientName: 'Ricardo Guerrero', lotNumber: '102 (P2)', amount: 8000, date: '2026-08-15', method: 'Depósito Bancario', concept: 'Reserva' }
];
