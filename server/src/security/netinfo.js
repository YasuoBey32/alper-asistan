// Sunucunun çalıştığı makinenin yerel ağ bilgisi. Sadece okuma; hiçbir tarama yapılmaz.
import os from 'node:os';

export function getLocalNetworkInfo() {
  const ifaces = os.networkInterfaces();
  const interfaces = Object.entries(ifaces).map(([name, addrs]) => ({
    name,
    addresses: (addrs || []).map((a) => ({
      family: typeof a.family === 'number' ? `IPv${a.family}` : a.family,
      address: a.address,
      netmask: a.netmask,
      cidr: a.cidr,
      internal: a.internal,
    })),
  }));
  const primary = interfaces
    .flatMap((i) => i.addresses.map((a) => ({ ...a, iface: i.name })))
    .filter((a) => a.family === 'IPv4' && !a.internal);
  const ips = primary.map((a) => a.address);
  return {
    hostname: os.hostname(),
    platform: `${os.type()} ${os.release()} (${os.arch()})`,
    localIPv4: ips,
    interfaces,
    spoken: ips.length
      ? `Bu bilgisayarın yerel IP adresi ${ips.join(', ')}. Toplam ${interfaces.length} ağ arayüzü görüyorum.`
      : `Dışa açık bir IPv4 adresi bulamadım. ${interfaces.length} ağ arayüzü var.`,
  };
}
