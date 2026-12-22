// Demo businesses for testing. Remove any time from the Discover page, or run: npm run seed:remove
import { prisma } from './db';
const D = [
 {n:'Adunni Couture',c:'Fashion',city:'Lagos',a:'Ankara, aso-oke and custom agbada, tailored in Surulere.',p:[['Ankara wrap dress','₦28,000'],['Aso-oke set','₦65,000'],['Custom agbada','₦85,000']],h:'Detty December outfits, ready in 5 days',b:'Book a fitting this week.',s:[1840,96,21]},
 {n:'Iya Kemi Party Kitchen',c:'Food',city:'Lagos',a:'Party jollof, small chops and event trays for owambe.',p:[['Jollof tray (serves 15)','₦45,000'],['Small chops box','₦18,000'],['Zobo 5L','₦6,500']],h:'Owambe catering from ₦45,000',b:'Free delivery across Lagos Island.',s:[1320,88,34]},
 {n:'Kano Leather Works',c:'Crafts',city:'Kano',a:'Hand-stitched leather slippers, bags and belts.',p:[['Leather slippers','₦12,000'],['Tote bag','₦35,000'],['Belt','₦9,000']],h:'Handmade Kano leather, delivered nationwide',b:'Order by Friday for pre-Christmas delivery.',s:[960,61,12]},
 {n:'Zuri Glow Studio',c:'Beauty',city:'Abuja',a:'Skincare, bridal makeup and gele tying in Wuse 2.',p:[['Bridal makeup','₦70,000'],['Glow facial','₦25,000'],['Gele tying','₦8,000']],h:'Bridal glow packages in Abuja',b:'Book early for 2027 weddings.',s:[1105,74,19]},
 {n:'PH Fixit Hub',c:'Tech',city:'Port Harcourt',a:'Same-day phone and laptop repair.',p:[['Screen replacement','from ₦25,000'],['Battery swap','₦15,000'],['Laptop service','₦12,000']],h:'Cracked screen? Fixed same day',b:'Walk in at Rumuola, no appointment.',s:[780,52,15]}];
export async function load(): Promise<number> {
  const ex = await prisma.business.count({ where: { demo: true } }); if (ex) return ex;
  const now = Date.now(), whatsapp = process.env.DEMO_WHATSAPP || '', types = ['impression', 'click', 'enquiry'];
  await prisma.$transaction(async tx => {
    for (const [k, d] of D.entries()) {
      const user = await tx.user.create({ data: { email: `demo${k + 1}@demo.jetboost.invalid`, pass: '!:!' } });
      const b = await tx.business.create({ data: { userId: user.id, name: d.n, category: d.c, city: d.city, about: d.a, whatsapp, demo: true, products: { create: d.p.map(([name, price]) => ({ name, price })) } } });
      const ad = await tx.ad.create({ data: { businessId: b.id, headline: d.h, body: d.b, category: d.c, city: d.city, budget: 20000 } });
      await tx.event.createMany({ data: types.flatMap((type, i) => Array.from({ length: d.s[i] }, () => ({ adId: ad.id, businessId: b.id, type, createdAt: new Date(now - Math.random() * 12096e5) }))) });
    }
  }, { timeout: 60000 });
  return D.length;
}
export const remove = async () => { const bs = await prisma.business.findMany({ where: { demo: true }, select: { userId: true } }); await prisma.user.deleteMany({ where: { id: { in: bs.map(b => b.userId) } } }); };
if (require.main === module) (async () => { if (process.argv[2] === 'remove') { await remove(); console.log('Demo data removed'); } else console.log('Loaded', await load(), 'demo businesses'); await prisma.$disconnect(); })().catch(e => { console.error(e.message); process.exit(1); });
