/** The catalog's rarities (English, from TCGdex) in the Portuguese names used in Brazil. */
const PT: Record<string, string> = {
  Common: 'Comum',
  Uncommon: 'Incomum',
  Rare: 'Rara',
  'Rare Holo': 'Rara Holo',
  'Holo Rare': 'Rara Holo',
  'Holo Rare V': 'Rara Holo V',
  'Holo Rare VMAX': 'Rara Holo VMAX',
  'Holo Rare VSTAR': 'Rara Holo VSTAR',
  'Rare Holo LV.X': 'Rara Holo LV.X',
  'Rare PRIME': 'Rara PRIME',
  'Ultra Rare': 'Ultra Rara',
  'Double rare': 'Rara Dupla',
  'Illustration rare': 'Rara Ilustração',
  'Special illustration rare': 'Rara Ilustração Especial',
  'Hyper rare': 'Rara Hiper',
  'Mega Hyper Rare': 'Mega Rara Hiper',
  'Secret Rare': 'Rara Secreta',
  'Shiny rare': 'Rara Brilhante',
  'Shiny rare V': 'Rara Brilhante V',
  'Shiny rare VMAX': 'Rara Brilhante VMAX',
  'Shiny Ultra Rare': 'Ultra Rara Brilhante',
  'Radiant Rare': 'Rara Radiante',
  'Amazing Rare': 'Rara Incrível',
  'ACE SPEC Rare': 'Rara ACE SPEC',
  'Classic Collection': 'Coleção Clássica',
  'Full Art Trainer': 'Treinador Arte Completa',
  'Black White Rare': 'Rara Preta e Branca',
  'Futuristic Rare': 'Rara Futurista',
  LEGEND: 'LENDA',
}

/** Portuguese name of a rarity; unknown ones (new sets) stay as the catalog has them. */
export function rarityLabel(rarity: string): string {
  return PT[rarity] ?? rarity
}
