// Kendi açık kaynak güvenlik araçlarını bağlayacağın yer.
// Her entegrasyon: { id, name, description, status: 'hazır' | 'planlandı', run?: async (args) => result }
// Kural: yalnızca savunma/izleme amaçlı, kendi cihazın ve iznin olan sistemler için.
export const integrations = [
  { id: 'alperradar', name: 'AlperRadar', description: 'Yerel ağ cihaz izleme (yol haritasında).', status: 'planlandı' },
  { id: 'livenessguard', name: 'LivenessGuard', description: 'Sahte yüz / canlılık tespiti (yol haritasında).', status: 'planlandı' },
];

export const listIntegrations = () => integrations.map(({ run, ...rest }) => ({ ...rest, runnable: typeof run === 'function' }));
