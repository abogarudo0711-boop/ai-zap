/**
 * vectorArt.js
 * 絵文字アイコンを一切使わない、シェイプ＆ライティング造形のベクターTCGイラスト群
 * ※AI画像生成のクォータ回復後に順次スタイルAのJPGへ差し替えるまでの暫定イラスト（HTTP 404ゼロ保証）
 */
import { getCardVisualMeta } from './cards.js';

function getSceneSvg(key, primary, accent) {
  switch (key) {
    case 'leader_cheat_kuro':
      return `
        <path d="M90 360 C90 250 110 215 150 215 C190 215 210 250 210 360 Z" fill="#1E1038" stroke="${accent}" stroke-width="2.5"/>
        <path d="M105 180 C105 118 195 118 195 180 L185 225 L115 225 Z" fill="#2E1065" stroke="${primary}" stroke-width="2.5"/>
        <circle cx="150" cy="176" r="28" fill="#0F0720"/>
        <path d="M134 174 L145 178 L136 182 Z M166 174 L155 178 L164 182 Z" fill="${accent}"/>
        <path d="M62 248 Q150 205 238 248" fill="none" stroke="${accent}" stroke-width="3" opacity="0.8"/>
        <circle cx="222" cy="145" r="22" fill="${primary}" fill-opacity="0.35" stroke="${accent}" stroke-width="2"/>
      `;
    case 'chick_sprout':
      return `
        <ellipse cx="150" cy="222" rx="52" ry="46" fill="#F8FAFC" stroke="${accent}" stroke-width="3"/>
        <path d="M102 214 C72 192 68 158 96 172 C104 176 108 192 108 206 Z" fill="#E0F2FE" stroke="${primary}" stroke-width="2.5"/>
        <path d="M198 214 C228 192 232 158 204 172 C196 176 192 192 192 206 Z" fill="#E0F2FE" stroke="${primary}" stroke-width="2.5"/>
        <path d="M138 178 L150 146 L162 178 Z" fill="${accent}"/>
        <circle cx="134" cy="210" r="5" fill="#0F172A"/>
        <circle cx="166" cy="210" r="5" fill="#0F172A"/>
        <polygon points="150,218 142,230 158,230" fill="#F59E0B"/>
      `;
    case 'salmon_knight':
      return `
        <path d="M150 92 L205 142 L192 246 L150 282 L108 246 L95 142 Z" fill="#064E3B" stroke="${accent}" stroke-width="3"/>
        <path d="M150 110 L150 264" stroke="${accent}" stroke-width="5" stroke-linecap="round"/>
        <path d="M114 166 L186 166" stroke="${primary}" stroke-width="6" stroke-linecap="round"/>
        <path d="M118 205 C140 185 160 185 182 205 C160 226 140 226 118 205 Z" fill="#FB7185" stroke="#FFF1F2" stroke-width="2"/>
      `;
    case 'pump_cub':
      return `
        <circle cx="150" cy="184" r="64" fill="#9A3412" stroke="${accent}" stroke-width="3"/>
        <circle cx="110" cy="134" r="16" fill="#EA580C" stroke="${accent}" stroke-width="2.5"/>
        <circle cx="190" cy="134" r="16" fill="#EA580C" stroke="${accent}" stroke-width="2.5"/>
        <circle cx="150" cy="190" r="44" fill="#FDBA74"/>
        <path d="M128 182 L142 186 L130 192 Z M172 182 L158 186 L170 192 Z" fill="#1C0A00"/>
        <polygon points="150,196 142,206 158,206" fill="#7C2D12"/>
        <path d="M132 216 Q150 228 168 216" fill="none" stroke="#7C2D12" stroke-width="3.5" stroke-linecap="round"/>
      `;
    case 'plank_golem':
      return `
        <polygon points="150,104 218,148 204,256 150,282 96,256 82,148" fill="#334155" stroke="${primary}" stroke-width="3.5"/>
        <polygon points="150,126 196,158 186,238 150,258 114,238 104,158" fill="#1E293B" stroke="${accent}" stroke-width="2"/>
        <rect x="122" y="168" width="20" height="8" rx="3" fill="${accent}"/>
        <rect x="158" y="168" width="20" height="8" rx="3" fill="${accent}"/>
        <polygon points="150,196 172,216 150,236 128,216" fill="${primary}"/>
      `;
    case 'pushup_wolf':
      return `
        <polygon points="104,116 134,158 166,158 196,116 206,194 150,260 94,194" fill="#1E293B" stroke="${primary}" stroke-width="3"/>
        <polygon points="116,136 136,166 112,182" fill="${primary}"/>
        <polygon points="184,136 164,166 188,182" fill="${primary}"/>
        <polygon points="124,188 142,194 128,200" fill="${accent}"/>
        <polygon points="176,188 158,194 172,200" fill="${accent}"/>
        <path d="M84 238 L216 238" stroke="${accent}" stroke-width="4" stroke-dasharray="10 6"/>
      `;
    case 'flex_cygnet':
    case 'stretch_swan':
      return `
        <path d="M82 224 C106 168 150 156 218 206 C192 246 116 254 82 224 Z" fill="#F0F9FF" stroke="${primary}" stroke-width="3"/>
        <path d="M168 196 C172 144 196 114 166 110 C142 108 134 130 148 140" fill="none" stroke="#F8FAFC" stroke-width="11" stroke-linecap="round"/>
        <path d="M74 202 C110 132 162 126 226 174" fill="none" stroke="${accent}" stroke-width="3" opacity="0.85"/>
        <path d="M64 252 Q150 278 236 252" fill="none" stroke="${primary}" stroke-width="3.5"/>
      `;
    case 'sleep_owl':
      return `
        <ellipse cx="150" cy="198" rx="58" ry="68" fill="#1E3A5F" stroke="${primary}" stroke-width="3"/>
        <circle cx="128" cy="176" r="18" fill="#0F172A" stroke="${accent}" stroke-width="2.5"/>
        <circle cx="172" cy="176" r="18" fill="#0F172A" stroke="${accent}" stroke-width="2.5"/>
        <path d="M118 176 Q128 184 138 176 M162 176 Q172 184 182 176" fill="none" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
        <polygon points="150,186 142,202 158,202" fill="#FBBF24"/>
        <path d="M206 106 A26 26 0 1 0 232 146 A20 20 0 1 1 206 106 Z" fill="#FEF08A"/>
      `;
    case 'sprint_fox':
    case 'hiit_cheetah':
      return `
        <polygon points="102,126 138,162 162,162 198,126 206,204 150,254 94,204" fill="#B45309" stroke="${accent}" stroke-width="3"/>
        <polygon points="150,164 186,206 150,248 114,206" fill="#FEF3C7"/>
        <polygon points="124,186 142,192 126,198" fill="#0F172A"/>
        <polygon points="176,186 158,192 174,198" fill="#0F172A"/>
        <polyline points="54,234 114,174 102,206 246,138" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    case 'caffeine_spark':
      return `
        <polygon points="164,96 106,194 152,194 134,274 202,170 154,170" fill="${accent}" stroke="#FFFFFF" stroke-width="3" stroke-linejoin="round"/>
        <circle cx="150" cy="186" r="76" fill="none" stroke="${primary}" stroke-width="3" stroke-dasharray="12 8"/>
      `;
    case 'sugar_imp':
      return `
        <circle cx="150" cy="188" r="56" fill="#6B21A8" stroke="${accent}" stroke-width="3"/>
        <circle cx="150" cy="188" r="22" fill="#0B1120" stroke="${primary}" stroke-width="2.5"/>
        <polygon points="104,136 122,110 132,144" fill="#C084FC"/>
        <polygon points="196,136 178,110 168,144" fill="#C084FC"/>
        <path d="M106 164 Q150 144 194 164" fill="none" stroke="#F472B6" stroke-width="8" stroke-linecap="round"/>
      `;
    case 'sloth_slime':
      return `
        <path d="M74 236 C74 154 114 128 150 128 C186 128 226 154 226 236 C226 260 74 260 74 236 Z" fill="#581C87" stroke="${primary}" stroke-width="3"/>
        <ellipse cx="128" cy="196" rx="12" ry="7" fill="${accent}"/>
        <ellipse cx="172" cy="196" rx="12" ry="7" fill="${accent}"/>
        <path d="M132 222 Q150 214 168 222" fill="none" stroke="#E9D5FF" stroke-width="3.5" stroke-linecap="round"/>
      `;
    case 'support_ai_advice':
      return `
        <rect x="86" y="114" width="128" height="154" rx="14" fill="#0C2A45" stroke="${primary}" stroke-width="3"/>
        <polyline points="106,222 132,190 156,204 194,146" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="194" cy="146" r="7" fill="#FEF08A"/>
        <line x1="106" y1="242" x2="194" y2="242" stroke="#38BDF8" stroke-width="3" opacity="0.6"/>
      `;
    case 'limit_squat':
      return `
        <line x1="62" y1="158" x2="238" y2="158" stroke="#E2E8F0" stroke-width="8" stroke-linecap="round"/>
        <rect x="74" y="126" width="18" height="64" rx="5" fill="${primary}" stroke="${accent}" stroke-width="2.5"/>
        <rect x="208" y="126" width="18" height="64" rx="5" fill="${primary}" stroke="${accent}" stroke-width="2.5"/>
        <path d="M96 248 L150 178 L204 248" fill="none" stroke="${accent}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    case 'sunrise_stretch':
      return `
        <circle cx="150" cy="176" r="46" fill="${accent}" fill-opacity="0.88"/>
        <path d="M56 232 Q150 194 244 232" fill="none" stroke="${primary}" stroke-width="5"/>
        <path d="M84 256 Q150 222 216 256" fill="none" stroke="#E0F2FE" stroke-width="3.5"/>
      `;
    case 'cheat_day':
      return `
        <polygon points="150,98 222,188 150,278 78,188" fill="#4C1D95" stroke="${accent}" stroke-width="3"/>
        <circle cx="150" cy="188" r="44" fill="${primary}" fill-opacity="0.55" stroke="#FEF08A" stroke-width="3"/>
        <polygon points="150,154 160,178 186,188 160,198 150,222 140,198 114,188 140,178" fill="#FEF08A"/>
      `;
    case 'water_charge':
      return `
        <path d="M150 102 C150 102 206 172 206 212 C206 244 180 268 150 268 C120 268 94 244 94 212 C94 172 150 102 150 102 Z" fill="#0284C7" stroke="#BAE6FD" stroke-width="3.5"/>
        <path d="M126 206 C126 226 138 242 152 246" fill="none" stroke="#E0F2FE" stroke-width="5" stroke-linecap="round"/>
      `;
    case 'force_switch':
      return `
        <path d="M76 154 L208 154 M176 124 L212 154 L176 184" fill="none" stroke="${accent}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M224 226 L92 226 M124 196 L88 226 L124 256" fill="none" stroke="${primary}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    case 'energy_break':
      return `
        <polygon points="164,96 108,188 152,188 136,274 198,170 154,170" fill="#38BDF8" opacity="0.45"/>
        <line x1="76" y1="118" x2="224" y2="262" stroke="${primary}" stroke-width="10" stroke-linecap="round"/>
        <line x1="224" y1="118" x2="76" y2="262" stroke="${accent}" stroke-width="7" stroke-linecap="round"/>
      `;
    case 'digital_detox':
      return `
        <circle cx="150" cy="188" r="68" fill="none" stroke="${primary}" stroke-width="5" stroke-dasharray="14 10"/>
        <circle cx="150" cy="188" r="42" fill="#083344" stroke="${accent}" stroke-width="3.5"/>
        <path d="M128 188 L172 188" stroke="#67E8F9" stroke-width="8" stroke-linecap="round"/>
      `;
    case 'gear_dumbell':
      return `
        <g transform="rotate(-24 150 188)">
          <rect x="104" y="178" width="92" height="20" rx="6" fill="#CBD5E1"/>
          <rect x="76" y="144" width="28" height="88" rx="8" fill="#334155" stroke="${accent}" stroke-width="3"/>
          <rect x="196" y="144" width="28" height="88" rx="8" fill="#334155" stroke="${accent}" stroke-width="3"/>
          <rect x="62" y="156" width="14" height="64" rx="5" fill="${primary}"/>
          <rect x="224" y="156" width="14" height="64" rx="5" fill="${primary}"/>
        </g>
      `;
    case 'gear_roller':
      return `
        <g transform="rotate(-22 150 188)">
          <rect x="74" y="150" width="152" height="76" rx="22" fill="#0E7490" stroke="#67E8F9" stroke-width="3.5"/>
          <ellipse cx="94" cy="188" rx="14" ry="34" fill="#083344" stroke="#67E8F9" stroke-width="2.5"/>
          <line x1="122" y1="154" x2="122" y2="222" stroke="#A5F3FC" stroke-width="3" stroke-dasharray="6 6"/>
          <line x1="156" y1="154" x2="156" y2="222" stroke="#A5F3FC" stroke-width="3" stroke-dasharray="6 6"/>
          <line x1="190" y1="154" x2="190" y2="222" stroke="#A5F3FC" stroke-width="3" stroke-dasharray="6 6"/>
        </g>
      `;
    case 'egg_boy':
    case 'egg_paladin':
      return `
        <ellipse cx="150" cy="192" rx="54" ry="70" fill="#FEF9C3" stroke="${accent}" stroke-width="3.5"/>
        <path d="M108 164 L132 146 L150 162 L168 146 L192 164" fill="none" stroke="${primary}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="134" cy="196" r="6" fill="#0F172A"/>
        <circle cx="166" cy="196" r="6" fill="#0F172A"/>
        <path d="M138 216 Q150 226 162 216" fill="none" stroke="#B45309" stroke-width="3.5" stroke-linecap="round"/>
        ${key === 'egg_paladin' ? `<polygon points="150,92 166,120 198,110 184,136 116,136 102,110 134,120" fill="${accent}" stroke="#FFFBEB" stroke-width="2"/>` : ''}
      `;
    case 'natto_slime':
    case 'natto_general':
      return `
        <path d="M78 240 C78 156 116 130 150 130 C184 130 222 156 222 240 C222 264 78 264 78 240 Z" fill="#92400E" stroke="${primary}" stroke-width="3.5"/>
        <ellipse cx="122" cy="182" rx="14" ry="10" fill="#D97706"/>
        <ellipse cx="176" cy="178" rx="14" ry="10" fill="#D97706"/>
        <path d="M92 224 Q150 202 208 224 M102 244 Q150 226 198 244" fill="none" stroke="#FEF3C7" stroke-width="3" opacity="0.85"/>
        <circle cx="132" cy="198" r="5" fill="#FEF08A"/>
        <circle cx="168" cy="198" r="5" fill="#FEF08A"/>
        ${key === 'natto_general' ? `<path d="M110 128 L150 96 L190 128" fill="none" stroke="${accent}" stroke-width="6" stroke-linecap="round"/>` : ''}
      `;
    case 'avocado_fairy':
      return `
        <path d="M150 112 C188 112 212 168 206 218 C202 252 178 270 150 270 C122 270 98 252 94 218 C88 168 112 112 150 112 Z" fill="#15803D" stroke="#86EFAC" stroke-width="3"/>
        <ellipse cx="150" cy="202" rx="40" ry="50" fill="#BEF264"/>
        <circle cx="150" cy="216" r="24" fill="#78350F" stroke="#FDE68A" stroke-width="2.5"/>
        <path d="M92 174 C58 148 56 120 96 144 M208 174 C242 148 244 120 204 144" fill="#DCFCE7" fill-opacity="0.7" stroke="${accent}" stroke-width="2"/>
      `;
    case 'abroller_beetle':
    case 'sixpack_knight':
      return `
        <circle cx="150" cy="192" r="58" fill="#7C2D12" stroke="${primary}" stroke-width="5"/>
        <circle cx="150" cy="192" r="28" fill="#0F172A" stroke="${accent}" stroke-width="3"/>
        <line x1="68" y1="192" x2="232" y2="192" stroke="#E2E8F0" stroke-width="7" stroke-linecap="round"/>
        ${key === 'sixpack_knight' ? `<rect x="128" y="130" width="18" height="22" rx="4" fill="${accent}"/><rect x="154" y="130" width="18" height="22" rx="4" fill="${accent}"/><rect x="128" y="158" width="18" height="22" rx="4" fill="${accent}"/><rect x="154" y="158" width="18" height="22" rx="4" fill="${accent}"/>` : ''}
      `;
    case 'deadlift_bear':
      return `
        <circle cx="110" cy="134" r="18" fill="#7C2D12" stroke="${accent}" stroke-width="3"/>
        <circle cx="190" cy="134" r="18" fill="#7C2D12" stroke="${accent}" stroke-width="3"/>
        <circle cx="150" cy="182" r="56" fill="#9A3412" stroke="${primary}" stroke-width="3.5"/>
        <line x1="56" y1="242" x2="244" y2="242" stroke="#F8FAFC" stroke-width="8" stroke-linecap="round"/>
        <rect x="64" y="210" width="18" height="64" rx="5" fill="${primary}" stroke="${accent}" stroke-width="2.5"/>
        <rect x="218" y="210" width="18" height="64" rx="5" fill="${primary}" stroke="${accent}" stroke-width="2.5"/>
        <circle cx="132" cy="174" r="6" fill="${accent}"/><circle cx="168" cy="174" r="6" fill="${accent}"/>
      `;
    case 'kettlebell_spirit':
      return `
        <path d="M118 148 C118 106 182 106 182 148" fill="none" stroke="${accent}" stroke-width="12" stroke-linecap="round"/>
        <circle cx="150" cy="206" r="58" fill="#1E293B" stroke="${primary}" stroke-width="4"/>
        <polygon points="150,174 166,204 150,234 134,204" fill="${accent}"/>
        <path d="M90 250 Q150 280 210 250" fill="none" stroke="${primary}" stroke-width="4"/>
      `;
    case 'spa_turtle':
    case 'onsen_tortoise':
      return `
        <path d="M84 220 C84 146 216 146 216 220 Z" fill="#0E7490" stroke="#67E8F9" stroke-width="3.5"/>
        <path d="M74 228 Q150 254 226 228" fill="none" stroke="#BAE6FD" stroke-width="6" stroke-linecap="round"/>
        <path d="M118 134 Q110 112 124 96 M150 128 Q142 104 156 88 M182 134 Q174 112 188 96" fill="none" stroke="#E0F2FE" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
        <circle cx="150" cy="186" r="18" fill="#083344" stroke="${accent}" stroke-width="2.5"/>
      `;
    case 'yoga_cat':
      return `
        <polygon points="104,132 126,164 96,178" fill="#0EA5E9" stroke="#BAE6FD" stroke-width="2.5"/>
        <polygon points="196,132 174,164 204,178" fill="#0EA5E9" stroke="#BAE6FD" stroke-width="2.5"/>
        <circle cx="150" cy="186" r="48" fill="#0284C7" stroke="#E0F2FE" stroke-width="3"/>
        <path d="M126 184 Q136 176 144 184 M156 184 Q164 176 174 184" fill="none" stroke="#FEF08A" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M74 252 Q150 220 226 252" fill="none" stroke="#67E8F9" stroke-width="4"/>
      `;
    case 'aroma_butterfly':
      return `
        <path d="M148 188 C94 118 52 140 76 196 C58 232 98 258 148 206 Z" fill="#38BDF8" fill-opacity="0.72" stroke="#E0F2FE" stroke-width="2.5"/>
        <path d="M152 188 C206 118 248 140 224 196 C242 232 202 258 152 206 Z" fill="#38BDF8" fill-opacity="0.72" stroke="#E0F2FE" stroke-width="2.5"/>
        <rect x="145" y="142" width="10" height="92" rx="5" fill="#FEF08A"/>
      `;
    case 'breath_dolphin':
      return `
        <path d="M74 220 C98 134 194 114 232 176 C204 192 176 218 154 256 C136 226 106 218 74 220 Z" fill="#06B6D4" stroke="#CFFAFE" stroke-width="3"/>
        <circle cx="190" cy="158" r="5" fill="#0F172A"/>
        <circle cx="114" cy="134" r="14" fill="none" stroke="${accent}" stroke-width="3"/>
        <circle cx="92" cy="160" r="8" fill="none" stroke="#BAE6FD" stroke-width="2.5"/>
      `;
    case 'rope_rabbit':
    case 'jumprope_hare':
      return `
        <ellipse cx="126" cy="126" rx="14" ry="44" fill="#FDE68A" stroke="${primary}" stroke-width="3"/>
        <ellipse cx="174" cy="126" rx="14" ry="44" fill="#FDE68A" stroke="${primary}" stroke-width="3"/>
        <circle cx="150" cy="196" r="46" fill="#FEF3C7" stroke="${primary}" stroke-width="3"/>
        <circle cx="134" cy="190" r="5.5" fill="#0F172A"/><circle cx="166" cy="190" r="5.5" fill="#0F172A"/>
        <ellipse cx="150" cy="194" rx="88" ry="66" fill="none" stroke="${accent}" stroke-width="4" stroke-dasharray="14 8"/>
      `;
    case 'catechin_leaf':
      return `
        <path d="M150 96 C214 134 222 222 150 272 C78 222 86 134 150 96 Z" fill="#10B981" stroke="${accent}" stroke-width="3.5"/>
        <path d="M150 112 L150 264 M150 162 L182 142 M150 198 L118 176 M150 226 L180 208" fill="none" stroke="#FEF08A" stroke-width="3.5" stroke-linecap="round"/>
      `;
    case 'cycle_hawk':
      return `
        <path d="M56 170 L150 132 L244 170 L186 214 L150 258 L114 214 Z" fill="#B45309" stroke="${accent}" stroke-width="3"/>
        <circle cx="102" cy="236" r="24" fill="none" stroke="${accent}" stroke-width="4"/>
        <circle cx="198" cy="236" r="24" fill="none" stroke="${accent}" stroke-width="4"/>
        <polygon points="150,152 164,186 150,204 136,186" fill="#FEF08A"/>
      `;
    case 'step_squirrel':
      return `
        <path d="M180 236 C236 220 236 124 176 124 C156 124 148 144 158 164" fill="none" stroke="${primary}" stroke-width="18" stroke-linecap="round"/>
        <circle cx="136" cy="186" r="42" fill="#D97706" stroke="${accent}" stroke-width="3"/>
        <circle cx="126" cy="180" r="5" fill="#0F172A"/>
        <polyline points="72,254 116,254 116,232 160,232 160,210 204,210" fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round"/>
      `;
    case 'snooze_phantom':
      return `
        <path d="M84 268 C84 142 114 106 150 106 C186 106 216 142 216 268 L186 244 L150 270 L114 244 Z" fill="#3B0764" stroke="${accent}" stroke-width="3.5"/>
        <path d="M118 110 L134 86 L150 104 L166 86 L182 110" fill="none" stroke="${accent}" stroke-width="5" stroke-linejoin="round"/>
        <path d="M122 174 L142 182 L124 188 Z M178 174 L158 182 L176 188 Z" fill="${accent}"/>
        <path d="M62 210 Q150 176 238 210" fill="none" stroke="#C084FC" stroke-width="4" opacity="0.8"/>
      `;
    case 'chips_gremlin':
    case 'chips_golem':
      return `
        <polygon points="150,104 218,162 198,256 102,256 82,162" fill="#D97706" stroke="${accent}" stroke-width="3.5"/>
        <polygon points="150,126 196,170 182,238 118,238 104,170" fill="#581C87" stroke="#FDE047" stroke-width="2.5"/>
        <circle cx="132" cy="184" r="7" fill="#FEF08A"/><circle cx="168" cy="184" r="7" fill="#FEF08A"/>
        <polyline points="122,216 138,206 150,218 162,206 178,216" fill="none" stroke="#F472B6" stroke-width="4"/>
      `;
    case 'midnight_ice':
      return `
        <polygon points="110,196 190,196 150,278" fill="#D97706" stroke="#FDE68A" stroke-width="3"/>
        <circle cx="150" cy="166" r="46" fill="#C084FC" stroke="#F5D0FE" stroke-width="3"/>
        <circle cx="150" cy="126" r="30" fill="#F472B6" stroke="#FCE7F3" stroke-width="2.5"/>
        <circle cx="136" cy="166" r="5" fill="#1E1038"/><circle cx="164" cy="166" r="5" fill="#1E1038"/>
      `;
    case 'enadori_imp':
      return `
        <rect x="108" y="114" width="84" height="148" rx="16" fill="#1E1038" stroke="${primary}" stroke-width="3.5"/>
        <polygon points="160,132 126,192 152,192 138,244 178,180 152,180" fill="#A3E635" stroke="#FEF08A" stroke-width="2"/>
        <polygon points="104,126 84,96 116,112" fill="${primary}"/><polygon points="196,126 216,96 184,112" fill="${primary}"/>
      `;
    case 'couch_lug':
      return `
        <rect x="68" y="168" width="164" height="84" rx="22" fill="#4C1D95" stroke="${primary}" stroke-width="3.5"/>
        <rect x="92" y="138" width="116" height="46" rx="14" fill="#6D28D9" stroke="#E9D5FF" stroke-width="2.5"/>
        <circle cx="128" cy="198" r="7" fill="${accent}"/><circle cx="172" cy="198" r="7" fill="${accent}"/>
        <path d="M132 224 Q150 232 168 224" fill="none" stroke="#F472B6" stroke-width="4" stroke-linecap="round"/>
      `;
    case 'sp_weekly_reset':
      return `
        <rect x="84" y="114" width="132" height="148" rx="16" fill="#1E293B" stroke="${primary}" stroke-width="3.5"/>
        <path d="M116 186 A34 34 0 1 1 150 220" fill="none" stroke="${accent}" stroke-width="7" stroke-linecap="round"/>
        <polygon points="116,168 100,194 128,194" fill="${accent}"/>
      `;
    case 'sp_golden_time':
      return `
        <circle cx="150" cy="186" r="64" fill="#451A03" stroke="${accent}" stroke-width="4"/>
        <polygon points="150,126 164,170 210,170 172,196 186,240 150,214 114,240 128,196 90,170 136,170" fill="${accent}"/>
      `;
    case 'sp_last_rep':
      return `
        <line x1="60" y1="186" x2="240" y2="186" stroke="#F8FAFC" stroke-width="9" stroke-linecap="round"/>
        <rect x="72" y="144" width="22" height="84" rx="6" fill="${primary}" stroke="${accent}" stroke-width="3"/>
        <rect x="206" y="144" width="22" height="84" rx="6" fill="${primary}" stroke="${accent}" stroke-width="3"/>
        <polygon points="150,114 166,154 134,154" fill="${accent}"/>
      `;
    case 'sp_morning_walk':
      return `
        <circle cx="150" cy="154" r="42" fill="${accent}"/>
        <path d="M56 236 Q150 198 244 236" fill="none" stroke="#34D399" stroke-width="7"/>
        <path d="M88 262 Q150 228 212 262" fill="none" stroke="${primary}" stroke-width="5"/>
      `;
    case 'sp_forbidden_kaedama':
      return `
        <path d="M78 196 C78 250 112 272 150 272 C188 272 222 250 222 196 Z" fill="#4C1D95" stroke="${accent}" stroke-width="4"/>
        <ellipse cx="150" cy="196" rx="72" ry="18" fill="#7C2D12" stroke="${accent}" stroke-width="3"/>
        <path d="M112 164 Q124 130 114 104 M150 158 Q162 124 152 96 M188 164 Q200 130 190 104" fill="none" stroke="#F472B6" stroke-width="5" stroke-linecap="round"/>
      `;
    case 'sp_forbidden_fullcourse':
      return `
        <ellipse cx="150" cy="214" rx="84" ry="34" fill="#064E3B" stroke="${accent}" stroke-width="4"/>
        <path d="M78 206 C78 140 222 140 222 206 Z" fill="#10B981" fill-opacity="0.72" stroke="#FEF08A" stroke-width="3.5"/>
        <circle cx="150" cy="138" r="14" fill="${accent}" stroke="#FFFBEB" stroke-width="2.5"/>
        <polygon points="150,156 160,180 186,180 165,194 173,218 150,204 127,218 135,194 114,180 140,180" fill="#FEF9C3"/>
      `;
    case 'sp_forbidden_deepwave':
      return `
        <circle cx="150" cy="188" r="76" fill="none" stroke="#22D3EE" stroke-width="4" stroke-dasharray="12 8"/>
        <circle cx="150" cy="188" r="52" fill="#083344" stroke="${accent}" stroke-width="3.5"/>
        <path d="M68 196 Q104 152 150 196 T232 196" fill="none" stroke="#67E8F9" stroke-width="7" stroke-linecap="round"/>
        <path d="M84 222 Q118 186 150 222 T216 222" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round"/>
      `;
    case 'sp_trainer_cheer':
      return `
        <polygon points="84,188 206,124 206,252" fill="${primary}" stroke="${accent}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M222 158 Q242 188 222 218 M236 140 Q262 188 236 236" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round"/>
      `;
    case 'gr_body_scale':
      return `
        <rect x="82" y="122" width="136" height="136" rx="22" fill="#0F172A" stroke="${primary}" stroke-width="4"/>
        <rect x="108" y="142" width="84" height="34" rx="8" fill="#083344" stroke="${accent}" stroke-width="2.5"/>
        <line x1="108" y1="206" x2="192" y2="206" stroke="#38BDF8" stroke-width="5" stroke-linecap="round"/>
        <line x1="108" y1="228" x2="168" y2="228" stroke="#67E8F9" stroke-width="5" stroke-linecap="round"/>
      `;
    case 'gr_bcaa_drink':
      return `
        <rect x="116" y="128" width="68" height="138" rx="16" fill="#0284C7" stroke="#BAE6FD" stroke-width="3.5"/>
        <rect x="128" y="102" width="44" height="24" rx="6" fill="#0F172A" stroke="${accent}" stroke-width="2.5"/>
        <polygon points="156,154 134,198 152,198 144,238 172,188 154,188" fill="${accent}"/>
      `;
    case 'gr_running_shoes':
      return `
        <path d="M74 224 C84 182 118 164 146 164 L176 192 L226 198 C236 202 238 226 222 232 L76 232 Z" fill="${primary}" stroke="${accent}" stroke-width="3.5" stroke-linejoin="round"/>
        <line x1="68" y1="242" x2="232" y2="242" stroke="#FEF08A" stroke-width="6" stroke-linecap="round"/>
      `;
    case 'gr_power_grip':
      return `
        <rect x="92" y="126" width="116" height="126" rx="18" fill="#1E293B" stroke="${primary}" stroke-width="4"/>
        <rect x="108" y="144" width="84" height="26" rx="8" fill="${accent}"/>
        <path d="M116 196 L150 228 L184 196" fill="none" stroke="${primary}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    case 'gr_sleep_mask':
      return `
        <path d="M70 184 C70 150 118 144 150 162 C182 144 230 150 230 184 C230 220 184 234 150 212 C116 234 70 220 70 184 Z" fill="#1E3A8A" stroke="#93C5FD" stroke-width="3.5"/>
        <path d="M138 184 A16 16 0 1 0 162 198 A12 12 0 1 1 138 184 Z" fill="${accent}"/>
      `;
    case 'gr_yoga_mat':
      return `
        <rect x="74" y="156" width="152" height="68" rx="22" fill="#0D9488" stroke="#5EEAD4" stroke-width="3.5"/>
        <ellipse cx="96" cy="190" rx="16" ry="30" fill="#115E59" stroke="#99F6E4" stroke-width="3"/>
        <circle cx="96" cy="190" r="8" fill="#042F2E" stroke="${accent}" stroke-width="2"/>
      `;
    case 'gear_watch':
    default:
      return `
        <rect x="124" y="96" width="52" height="184" rx="14" fill="#1E293B" stroke="#475569" stroke-width="2.5"/>
        <rect x="102" y="136" width="96" height="104" rx="22" fill="#0F172A" stroke="${accent}" stroke-width="3.5"/>
        <polyline points="116,192 134,192 144,166 158,214 168,184 184,184" fill="none" stroke="#34D399" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      `;
  }
}

export function buildVectorArt(card) {
  const el = getCardVisualMeta(card);
  const key = card.art?.vectorKey || card.baseId || card.id;
  const primary = el.color || '#14B8A6';
  const accent = '#FDE047';

  return `
    <svg class="vt-art-img" viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="vbg_${card.id}" cx="50%" cy="42%" r="68%">
          <stop offset="0%" stop-color="${primary}" stop-opacity="0.72"/>
          <stop offset="56%" stop-color="#111C33" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="#060A15" stop-opacity="1"/>
        </radialGradient>
        <linearGradient id="vbeam_${card.id}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.5"/>
          <stop offset="100%" stop-color="${primary}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <rect width="300" height="400" fill="url(#vbg_${card.id})"/>
      <polygon points="150,188 0,0 82,0" fill="url(#vbeam_${card.id})" opacity="0.34"/>
      <polygon points="150,188 300,0 218,0" fill="url(#vbeam_${card.id})" opacity="0.34"/>
      <circle cx="150" cy="188" r="106" fill="none" stroke="${primary}" stroke-width="1.5" opacity="0.45"/>
      <circle cx="62" cy="94" r="3.5" fill="${accent}" opacity="0.8"/>
      <circle cx="242" cy="108" r="3" fill="#FFFFFF" opacity="0.75"/>
      <circle cx="234" cy="256" r="4" fill="${primary}" opacity="0.75"/>
      <circle cx="70" cy="252" r="3" fill="${accent}" opacity="0.7"/>
      ${getSceneSvg(key, primary, accent)}
    </svg>
  `;
}
