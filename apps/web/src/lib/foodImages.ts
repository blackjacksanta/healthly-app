/**
 * Maps food/meal names & categories to clean, high-resolution Unsplash food photography.
 */
const CATEGORY_PHOTOS: Record<string, string> = {
  thai_dish: 'https://images.unsplash.com/photo-1559314809-0d155014e29e?auto=format&fit=crop&w=400&q=75',
  protein: 'https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=400&q=75',
  carb: 'https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?auto=format&fit=crop&w=400&q=75',
  dairy: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=400&q=75',
  fruit: 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?auto=format&fit=crop&w=400&q=75',
  fat: 'https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?auto=format&fit=crop&w=400&q=75',
  packaged: 'https://images.unsplash.com/photo-1505576399279-565b52d4ac71?auto=format&fit=crop&w=400&q=75',
  general: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=75',
};

export function getFoodPhotoUrl(name: string, category?: string): string {
  const n = name.toLowerCase();

  if (n.includes('กะเพรา') || n.includes('kra pao')) {
    return 'https://images.unsplash.com/photo-1626804475297-41608ea09aeb?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('ข้าวมันไก่') || n.includes('หมูแดง') || n.includes('chicken rice')) {
    return 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('ก๋วยเตี๋ยว') || n.includes('noodle') || n.includes('ผัดไทย') || n.includes('pad thai')) {
    return 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('ต้มยำ') || n.includes('tom yum') || n.includes('โจ๊ก') || n.includes('congee') || n.includes('soup')) {
    return 'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('สลัด') || n.includes('salad') || n.includes('ส้มตำ') || n.includes('ลาบ') || n.includes('ผัก')) {
    return 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('แซลมอน') || n.includes('salmon') || n.includes('ปลา') || n.includes('ทูน่า') || n.includes('tuna') || n.includes('fish')) {
    return 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('กุ้ง') || n.includes('shrimp')) {
    return 'https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('ไข่') || n.includes('egg')) {
    return 'https://images.unsplash.com/photo-1482049016688-2d3e1b311543?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('อกไก่') || n.includes('ไก่') || n.includes('chicken')) {
    return 'https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('เนื้อ') || n.includes('beef') || n.includes('หมู') || n.includes('pork')) {
    return 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('เต้าหู้') || n.includes('tofu')) {
    return 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('ข้าวโอ๊ต') || n.includes('oat') || n.includes('ขนมปัง') || n.includes('bread')) {
    return 'https://images.unsplash.com/photo-1517673132405-a56a62b18caf?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('โยเกิร์ต') || n.includes('yogurt') || n.includes('นม') || n.includes('milk') || n.includes('เวย์') || n.includes('whey')) {
    return 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('กล้วย') || n.includes('banana')) {
    return 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('แอปเปิ้ล') || n.includes('apple')) {
    return 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('อะโวคาโด') || n.includes('avocado')) {
    return 'https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('อัลมอนด์') || n.includes('almond') || n.includes('ถั่ว') || n.includes('nut')) {
    return 'https://images.unsplash.com/photo-1508061253366-f7da158b6d46?auto=format&fit=crop&w=400&q=75';
  }
  if (n.includes('ข้าว') || n.includes('rice')) {
    return 'https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?auto=format&fit=crop&w=400&q=75';
  }

  return CATEGORY_PHOTOS[category ?? 'general'] ?? CATEGORY_PHOTOS.general!;
}
