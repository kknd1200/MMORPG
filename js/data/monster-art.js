// 기존 종족·전투 수치와 분리한 방향별 시트 정보. 전용 원화가 없는 종은 기존 시트를 사용.
// 원본 몬스터 ID → [파일명, 몸 높이, 대기 자세의 대표 폭] (128px 칸 기준)
const ATLAS = {
  'GEAR-01-01': ['slime', 38, 50], // 슬라임
  'GEAR-01-02': ['rat_swarm', 38, 37], // 들쥐 떼
  'GEAR-01-05': ['fairy', 42, 33], // 숲 요정
  'GEAR-01-06': ['slime_king_charhui', 90, 122], // 슬라임 왕
  'GEAR-02-01': ['goblin_archer', 48, 29], // 고블린 궁수
  'GEAR-02-02': ['tamed_wolf', 50, 50], // 굶주린 늑대
  'GEAR-02-03': ['goblin_scout', 48, 27], // 고블린 정찰병
  'GEAR-02-04': ['hellhound', 58, 45], // 사냥개
  'GEAR-02-05': ['goblin_skirmisher', 48, 26], // 고블린 약탈자
  'GEAR-02-06': ['goblin_king_gundar', 90, 74], // 고블린 투석대장
  'GEAR-03-01': ['skeleton_mage', 60, 32], // 해골 마법사
  'GEAR-03-02': ['skeleton', 60, 31], // 해골 병사
  'GEAR-03-03': ['skeleton_shieldbearer', 62, 42], // 해골 방패병
  'GEAR-03-04': ['half_rotten_corpse', 62, 36], // 미라
  'GEAR-03-05': ['skeleton_royal_guard', 68, 38], // 해골 사령관
  'GEAR-03-06': ['death_knight', 80, 61], // 묘지기 본크러셔
  'GEAR-04-01': ['spider_poison', 40, 44], // 독침 거미
  'GEAR-04-02': ['cave_bat', 40, 59], // 동굴 박쥐 무리
  'GEAR-04-03': ['spiderling', 25, 30], // 거미 유충
  'GEAR-04-05': ['cave_moth', 45, 51], // 동굴나방
  'GEAR-04-06': ['arachne_queen', 95, 77], // 거미 여왕 아라크네
  'GEAR-05-01': ['goblin_warrior', 52, 43], // 오크 전사
  'GEAR-05-02': ['goblin_shaman', 48, 32], // 오크 주술사
  'GEAR-05-03': ['corrupted_goblin_archer', 50, 29], // 오크 쇠뇌병
  'GEAR-05-04': ['mutant_goblin', 52, 37], // 오크 망치병
  'GEAR-05-06': ['goblin_knight_karshan', 62, 51], // 오크 대족장 그락
  'GEAR-06-01': ['lizardman', 70, 47], // 리자드맨 투창병
  'GEAR-06-02': ['vengeful_human_poison', 65, 32], // 늪 망령
  'GEAR-06-03': ['corrupted_goblin', 50, 32], // 늪 잠복병
  'GEAR-06-05': ['elemental_poison', 52, 27], // 갈대 정령
  'GEAR-07-03': ['cave_bat_earth', 40, 59], // 동굴 박쥐
  'GEAR-08-02': ['vengeful_human_dark', 65, 32], // 망령
  'GEAR-08-05': ['hellhound_dark', 58, 45], // 유령 사냥개
  'GEAR-09-02': ['lich_king', 95, 58], // 리치
  'GEAR-09-04': ['vengeful_human_fire', 65, 32], // 촛불 유령
  'GEAR-09-05': ['corrupted_goblin_knight', 58, 41], // 미궁 문지기
  'STR-01-01': ['boar_earth', 52, 50], // 바위 멧돼지
  'STR-07-05': ['mutant_wolf', 55, 54], // 뿔 늑대
  'STR-08-02': ['elemental_fire', 52, 27], // 불도깨비
  'STR-09-01': ['skeleton_spearman', 62, 44], // 해골 곤봉병
  'STR-09-02': ['bone_wolf_earth', 52, 49], // 뼈뿔 야수
  'STR-09-03': ['skeleton_archer', 60, 33], // 해골 사냥꾼
  'STR-09-04': ['spartoi', 65, 39], // 해골 북잡이
  'STR-09-05': ['bone_wolf', 52, 49], // 용골 야수
  'STR-09-06': ['skeleton_warrior_durakan', 72, 55], // 해골 군장 테라크
  'STR-10-03': ['elemental_fire', 52, 27], // 붉은 광석 정령
  'AGI-01-03': ['goblin_archer_poison', 48, 29], // 숲 궁수
  'AGI-04-02': ['hellhound_fire', 58, 45], // 사막 사냥개
  'AGI-06-03': ['vengeful_warrior_yuunus', 75, 45], // 단검 선원
  'AGI-06-06': ['wolf_breeder_zieler', 65, 38], // 부두 추적대장 파즈
  'AGI-07-02': ['cave_moth_water', 45, 51], // 은빛 날개벌레
  'AGI-07-04': ['skeleton_sniper_dark', 62, 42], // 밤의 사수
  'AGI-07-05': ['fairy_poison', 42, 33], // 꽃가루 정령
  'AGI-08-02': ['cave_moth_fire', 45, 51], // 칼날 나방
  'AGI-10-03': ['elemental', 52, 27], // 거울 정령
  'INT-01-02': ['corrupted_elemental', 58, 30], // 먹물 정령
  'INT-01-04': ['fairy_lightning', 42, 33], // 별가루 정령
  'INT-02-03': ['vengeful_human_fire', 65, 32], // 촛대 유령
  'INT-03-01': ['cave_bat_water', 40, 59], // 유리 박쥐
  'INT-03-05': ['elemental_lightning', 52, 27], // 빛의 정령
  'INT-04-03': ['vengeful_human_dark', 65, 32], // 허수 유령
  'INT-04-04': ['corrupted_slime', 40, 42], // 마력 슬라임
  'INT-04-05': ['elemental_lightning', 52, 27], // 황금 수정령
  'INT-05-04': ['elemental_lightning', 52, 27], // 코일 정령
  'INT-06-02': ['cave_moth', 45, 51], // 초록 나방
  'INT-06-05': ['fairy_poison', 42, 33], // 씨앗 정령
  'INT-07-01': ['vengeful_human_water', 65, 32], // 서리 유령
  'INT-07-04': ['cave_bat_water', 40, 59], // 얼음 박쥐
  'INT-08-02': ['corrupted_elemental', 58, 30], // 공허 구체
  'INT-08-03': ['vengeful_human', 65, 32], // 표식 유령
  'INT-09-02': ['fairy_water', 42, 33], // 별자리 정령
  'INT-09-03': ['elemental_lightning', 52, 27], // 황금 연금령
  'INT-10-03': ['vengeful_human_pares', 70, 34], // 시간 유령
  'INT-10-04': ['bone_wolf_earth', 52, 49], // 톱니 늑대
  'VIT-02-03': ['elemental_water', 52, 27], // 거품 정령
  'VIT-03-04': ['slime_poison', 38, 50], // 수액 슬라임
  'VIT-04-03': ['elemental_fire', 52, 27], // 붉은 산호 정령
  'VIT-05-01': ['worker_bee', 42, 39], // 갑옷벌
  'VIT-05-05': ['elemental_poison', 52, 27], // 약초 정령
  'VIT-06-02': ['slime', 38, 50], // 온천 진흙괴물
  'VIT-07-03': ['werewolf_earth', 72, 44], // 강철 늑대
  'VIT-08-04': ['vengeful_human_water', 65, 32], // 심해 유령
  'VIT-08-05': ['corrupted_elemental', 58, 30], // 검은 물 정령
  'VIT-09-01': ['bone_wolf_water', 52, 49], // 푸른 뼈짐승
  'VIT-09-02': ['cave_bat_earth', 40, 59], // 뿌리 박쥐
  'VIT-10-02': ['vengeful_human', 65, 32], // 껍질 유령
};

export function monsterArt(src) {
  const entry = ATLAS[src.id];
  if (!entry) return src.art;
  const [name, bodyHeight, bodyWidth] = entry;
  return { ...src.art, sheet: `mon15/${name}`, bodyHeight, bodyWidth, centerX: 64, footY: 120 };
}
