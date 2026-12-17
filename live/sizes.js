// in-game sprite sizes in view px: { name: [w, h] } (engine.md §7 "Display size vs texture size"), from one height per name
(function () {
  const HEIGHT = {
    town_smith: 84, town_guard: 82, town_keeper: 82, town_enchanter: 82, town_porter: 79, town_mason: 79, town_sweeper: 75, town_child: 55, town_hen_white: 25, town_hen_red: 25, town_hen_grey: 25,
    town_tool_hammer: 26, town_tool_tongs: 30, town_tool_broom: 62, town_tool_sack: 34, town_tool_crate: 32, town_tool_stone: 22, town_tool_spear: 90, town_tool_staff: 84, town_tool_grain: 16,
    serpent__body: 154, serpent__tail: 70, hero: 84, hero_back: 84, en_skeleton: 76, en_goblin: 72, en_spider: 53, en_cultist: 84, en_ghost: 74, en_brute: 112, en_imp: 58, en_golem: 128, en_colossus: 230, en_salamander: 92, en_drowned: 82, en_slime: 44, en_crab: 62, en_eel: 100, en_skel_archer: 78, en_skel_mage: 78,
    barrel: 56, crate: 51, pot: 36, chest: 43, chest_open: 52, chest_open_gold: 57, chest_iron: 51, chest_iron_open: 66, chest_gold: 55, chest_gold_open: 66, chest_boss: 67, chest_boss_open: 80, bones: 30, candles: 33, torch_sconce: 46, banner: 64, table: 52,
    stairs: 64, stairs_up: 96, stairs_up_free: 76, balustrade: 26, stairs_tier: 112, waystone: 100, waystone_runes: 100, brazier: 51, coffin: 51, coffin_open: 51, statue: 117, pillar: 89, crystal: 81, altar: 56, cage: 81, wanderer: 78, note_scrap: 24, cage_big: 104, cage_big_open: 112, rack: 71,
    bookshelf: 107, grave: 51, treasure: 52, door: 64, portrait: 140, padlock: 28, table_candles: 58,
    merchant: 78, shop_counter: 52, shop_scales: 40, shop_shelf: 104, shop_weapons: 58, shop_armor: 80, shop_sacks: 44, shop_gold: 32,
    shop_barrel: 66, shop_sign: 38, shop_lantern: 64, shop_crate: 34, shop_gems: 24,
    vase_a: 60, vase_b: 48, vase_c: 60, candlestick: 60, candelabra: 66, torch_stand: 76,
    queen_crown: 47, spider_eggs: 40, water_basin: 40, water_basin_ice: 40, water_spout: 42, water_grate: 36, water_drain: 34, water_stone_a: 18, water_stone_b: 18,
    shroom_a: 40, shroom_b: 56, crystal_cv: 84,
    stalag_a: 54, stalag_b: 74, boulder_a: 44, boulder_b: 32, shard_0: 11, shard_1: 14, shard_2: 13, shard_3: 13, shard_4: 11, shard_5: 8, shard_6: 10, shard_7: 6, lily_cv: 24, weed_cv: 40, wreck_cv: 50, wreck_cv_broken: 36, skel_cv: 44, tent_cv: 80,
    campfire_cv: 36, bridge_post: 54, bridge_torch: 74, ford_a: 20, ford_b: 17,
    // the start town (R-17, TASKS 1004): one or two tiles tall at most, by the style bible's town rule; the tree and the adit 70
    anvil_tw: 46, wall_end_tw_a: 40, wall_end_tw_b: 40, wall_end_tw_c: 34, wall_end_tw_d: 38, forge_tw: 72, forge_mg: 64, stairs_mg: 64, stairs_up_mg: 84, lectern_tw: 54, flasks_tw: 68, board_tw: 62, orebin_tw: 44, bench_tw: 28, logs_tw: 40, herbs_tw: 32, cart_tw: 55, cart_tw_half: 50, cart_tw_empty: 50, stoneyard_tw: 130, picks_tw: 50,
    blocks_tw: 36, campfire_tw: 42, ore_tw: 22, tree_tw: 70, tree_tw_b: 52, tree_tw_c: 60, stairs_tw: 124, awning_tw: 84, stall_tw: 64, well_tw: 62, adit_tw: 67, basket_tw: 24, bucket_tw: 24, hay_tw: 30, beam_tw: 24, wheel_tw: 34, torch_stand_b: 76, grate_tw_c: 76, cart_tw_f: 48, cart_tw_f_half: 40, cart_tw_f_empty: 40, gate_tw: 140, stone_tw_a: 54, stone_tw_b: 40,
    grate_tw: 76, grate_tw_b: 76, ivy_tw: 50, ivy_tw_b: 40, dc_fern_tw: 24, dc_fern_tw_b: 18, dc_grass_tw_b: 24, dc_flowers_tw_a: 11, dc_flowers_tw_b: 12, dc_bush_tw: 28, dc_moss_tw_a: 44, dc_moss_tw_b: 40, dc_grass_tw: 20, dc_flowers_tw: 20, dc_leaves_tw: 16, disc_tw: 96, runes_tw: 72,
    basalt_a: 72, basalt_b: 44, slab_mg_a: 32, slab_mg_b: 32, slab_mg_c: 28, slab_mg_d: 28, bridge_post_mg: 54, arch_mg: 172, boulder_mg_a: 44, boulder_mg_b: 32, obsidian_mg: 84, skel_mg: 44, banner_mg: 96, vent_mg: 22,
    edge_outer_rb_a: 64, edge_outer_rb_b: 64, edge_inner_rb_a: 64, edge_inner_rb_b: 64, edge_end_rb_a: 50, edge_end_rb_b: 50, rack_sword_rb_a: 64, rack_spear_rb: 64,
    stove_rb: 64, shields_rb: 64, barrel_cradle_rb_a: 64, wine_rack_rb_a: 64, long_table_rb_a: 64, hearth_ring_rb: 64, cauldron_rb: 56, cage_fence_rb_a: 54,
    door_frame_rb: 94, door_frame_gl: 102, door_side_rb: 128, door_side_gl: 128,
    cage_door_rb: 64, dais_rb: 64, rack_sword_rb_b: 64, arrows_crate_rb: 64, desk_rb_a: 64, desk_rb_b: 64, round_table_rb: 64, stool_rb: 32,
    side_table_rb: 40, barrel_cradle_rb_b: 60, bucket_rb: 32, wine_rack_rb_b: 64, bottle_crate_rb_a: 64, bottle_crate_rb_b: 36, lantern_rb_a: 58, lantern_rb_b: 52,
    wicker_flask_rb: 44, grate_big_rb: 64, long_table_rb_b: 47, long_table_rb_c: 64, bench_rb_a: 28, bench_rb_b: 30, woodpile_rb: 50, hatch_rb_a: 50,
    hatch_rb_b: 58, grate_small_rb_a: 31, grate_small_rb_b: 31, cage_fence_rb_b: 42, chain_table_rb: 64, spider_egg_rb_a: 40, spider_egg_rb_b: 36, bowl_rb: 10,
    shackles_rb: 15, chain_floor_rb: 28, scroll_rb: 12, anvil_slab_rb: 30, rope_rb: 36, stairs_rb: 64, wd_ring_rb_a: 18, wd_ring_rb_b: 18,
    wd_chain_rb_a: 31, wd_chain_rb_b: 31, wd_cloth_rb: 40, wd_hole_rb_a: 13, wd_hole_rb_b: 13, wd_hole_rb_c: 13, wd_crack_rb_a: 20, wd_crack_rb_b: 18,
    wd_crack_rb_c: 14, wd_soot_rb_a: 38, wd_soot_rb_b: 34, wd_bracket_rb_a: 15, wd_bracket_rb_b: 15, wd_shelf_rb: 64,
    edge_outer_gl_a: 64, edge_outer_gl_b: 64, edge_inner_gl_a: 64, edge_inner_gl_b: 64, edge_end_gl_a: 50,
    edge_end_gl_b: 50, rack_sword_gl_a: 64, rack_spear_gl: 64, grindstone_gl: 64, shields_gl: 64,
    barrel_cradle_gl_a: 64, wine_rack_gl_a: 64, ice_pile_gl: 64, cauldron_gl: 64, long_table_gl_a: 64,
    brazier_gl: 64, dummy_gl: 64, stairs_gl: 64, rack_sword_gl_b: 64, rack_axe_gl: 64,
    lantern_crate_gl_a: 64, lantern_crate_gl_b: 46, lantern_keg_gl: 64, lantern_gl: 36, trough_gl: 40, arrows_crate_gl: 64, frost_crate_gl: 56,
    ice_block_gl: 50, hoop_gl: 30, rope_gl_a: 40, rope_gl_b: 36, campring_gl: 40,
    barrel_cradle_gl_b: 60, keg_gl_a: 46, keg_gl_b: 44, barrel_open_gl: 56, barrel_broken_gl: 60,
    sacks_gl_a: 44, sacks_gl_b: 47, wine_rack_gl_b: 64, bowl_stone_gl: 37, bench_gl_a: 22,
    bench_gl_b: 22, long_table_gl_b: 64, long_table_gl_c: 60, stool_gl_a: 40, stool_gl_b: 36,
    desk_gl_a: 64, desk_gl_b: 50, spider_egg_gl_a: 42, spider_egg_gl_b: 38, wd_icicles_gl_a: 12,
    wd_icicles_gl_b: 13, wd_icicles_gl_c: 16, wd_icicles_gl_d: 20, wd_icicles_gl_e: 19, wd_icicles_gl_f: 20,
    wd_icicles_gl_g: 40, wd_icicles_gl_h: 40, wd_frost_gl_a: 36, wd_frost_gl_b: 30, wd_frost_gl_c: 24,
    wd_vein_gl: 96, wd_ring_gl_a: 18, wd_ring_gl_b: 18, wd_post_gl_a: 38, wd_post_gl_b: 38,
    wd_cloth_gl: 28, wd_hole_gl_a: 25, wd_hole_gl_b: 25, edge_plank_gl_a: 16, edge_plank_gl_b: 12,
    edge_post_gl_a: 54, edge_rift_gl_a: 64, edge_rift_gl_b: 64, stairs_small_gl: 23, hatch_gl_a: 36, hatch_gl_b: 44, grate_gl_a: 36, grate_gl_b: 36, trap_plate_gl: 64, trap_plate_rb: 64,
    cocoon_rb_a: 56, cocoon_rb_b: 32, egg_clutch_rb: 40, wd_web_rb_a: 48, wd_web_rb_b: 36,
    ice_altar_gl: 56, sarcophagus_gl_a: 64, sarcophagus_gl_b: 37, lectern_gl: 56, ice_column_gl: 80, wd_runes_gl: 32,
  };
  // a long piece is drawn no wider than this (view px), lower than its height when its painting comes out wider than planned
  const WIDTH_MAX = {
    long_table_gl_a: 144, long_table_gl_b: 160, long_table_gl_c: 128, desk_gl_a: 136, shields_gl: 104, ice_pile_gl: 104, rack_sword_gl_a: 96, rack_spear_gl: 68,
    rack_axe_gl: 70, cauldron_gl: 60, hoop_gl: 48, trough_gl: 64, rope_gl_a: 34, rope_gl_b: 40, barrel_cradle_gl_a: 88, barrel_cradle_gl_b: 84, stairs_gl: 96,
  };
  // the long side of a floor decal in view px, by name; a decal with no entry takes DECAL_LONG_DEFAULT (times the decal's own scale)
  const DECAL_LONG_DEFAULT = 40;
  const DECAL_LONG = {
    dc_bloodpuddle_rb_a: 160, dc_bloodpuddle_rb_b: 110, dc_bloodsplat_rb_a: 44, dc_bloodsplat_rb_b: 36, dc_bloodsplat_rb_c: 28, dc_blooddrops_rb_a: 30,
    dc_blooddrops_rb_b: 24, dc_crack_rb_a: 70, dc_crack_rb_b: 50, dc_crack_rb_c: 34, dc_crack_rb_d: 28, dc_damp_rb_a: 112,
    dc_damp_rb_b: 70, dc_grease_rb: 38, dc_drag_rb: 90, dc_cloth_rb_a: 25, dc_cloth_rb_b: 28, dc_brickpatch_rb_a: 100,
    dc_brickpatch_rb_b: 70, dc_brickpatch_rb_c: 50, dc_web_rb_a: 56, dc_web_rb_b: 40, dc_rubble_rb_a: 38, dc_rubble_rb_b: 28,
    dc_rubble_rb_c: 20, dc_coins_rb: 30, dc_strawspill_rb_a: 25, dc_strawspill_rb_b: 22, dc_strawbed_rb_a: 75, dc_strawbed_rb_b: 70,
    dc_bones_rb_a: 24, dc_bones_rb_b: 17, dc_pebbles_rb: 24, dc_moss_rb: 16, dc_embers_rb: 24, dc_wax_rb: 12,
    dc_shavings_rb: 28, dc_crumbs_rb: 20, dc_glass_rb: 22, dc_nails_rb: 16, carpet_rb: 64, web_nest_rb: 192,
    dc_footrubble_rb_a: 96, dc_footrubble_rb_b: 76, dc_footrubble_rb_c: 56, dc_footrubble_rb_d: 60, dc_footrubble_rb_e: 50,
    // the flat pieces a dressed floor lays into the floor as decals: their drawn width
    grate_small_rb_a: 53, grate_small_rb_b: 67, grate_big_rb: 104, hatch_rb_a: 76, hatch_rb_b: 92,
    dc_icecrack_gl_a: 100, dc_icecrack_gl_b: 70, dc_icecrack_gl_c: 50, dc_icecrack_gl_d: 34,
    dc_frostslab_gl_a: 88, dc_frostslab_gl_b: 70, dc_frostslab_gl_c: 50, dc_snowdrift_gl_a: 50,
    dc_snowdrift_gl_b: 44, dc_snowdrift_gl_c: 32, dc_snowbank_gl_a: 112, dc_snowbank_gl_b: 88,
    dc_snowbank_gl_c: 64, dc_snowprints_gl_a: 112, dc_snowprints_gl_b: 88, dc_snowprints_gl_c: 62,
    dc_iceshard_gl_a: 31, dc_iceshard_gl_b: 24, dc_iceshard_gl_c: 16, dc_iceshard_gl_d: 10,
    dc_icepuddle_gl_a: 100, dc_icepuddle_gl_b: 62, dc_melt_gl: 31, dc_grit_gl: 40,
    dc_coins_gl: 30, dc_bottle_gl: 38, dc_strawspill_gl_a: 50, dc_strawspill_gl_b: 38,
    dc_strawbed_gl_a: 128, dc_strawbed_gl_b: 100, dc_strawbed_gl_c: 75, dc_bones_gl_a: 24,
    dc_bones_gl_b: 17, dc_bonepile_gl_a: 50, dc_bonepile_gl_b: 40, dc_rubble_gl_a: 38,
    dc_rubble_gl_b: 28, dc_rubble_gl_c: 20, dc_winepuddle_gl: 88, dc_winedrops_gl_a: 24,
    dc_winedrops_gl_b: 20, dc_bloodsplat_gl: 28, dc_grain_gl: 24, dc_ash_gl_a: 24,
    dc_ash_gl_b: 38, dc_web_gl_a: 62, dc_web_gl_b: 40, web_nest_gl: 192,
    dc_clods_gl: 28, dc_crumbs_gl: 20, dc_pelt_gl: 36, dc_splinters_gl: 28,
    grate_gl_a: 50, grate_gl_b: 56, hatch_gl_a: 72, hatch_gl_b: 80, stairs_small_gl: 50,
    dc_webfloor_rb: 120, dc_bonepile_rb: 50, ritual_circle_gl: 192, dc_pages_gl: 30,
  };

  const S = (window.SIZES = window.SIZES || {}), A = window.ASSETS || {};
  window.SIZE_TABLES = { HEIGHT, WIDTH_MAX, DECAL_LONG, DECAL_LONG_DEFAULT };
  for (const n in HEIGHT) if (A[n]) { const w = HEIGHT[n] * A[n].w / A[n].h, k = Math.min(1, (WIDTH_MAX[n] || w) / w); S[n] = [Math.round(w * k), Math.round(HEIGHT[n] * k)]; }
  // a small slime is the slime's painting drawn smaller: its own name, so everything sized by 'en_' + type finds it
  const ALIAS = { en_slime_s: ['en_slime', 28], en_mimic: ['chest', 50] };
  for (const n in ALIAS) { const [src, h] = ALIAS[n]; if (A[src]) S[n] = [Math.round(h * A[src].w / A[src].h), h]; }
  // (TASKS 1710) the long bow is a thin stave: at the common 56 it read as a hairline on the floor
  const ICON = { it_bow_l: 66 };
  for (const n in A) if (n.startsWith('it_') || n.startsWith('ab_') || n.startsWith('qi_')) { const m = ICON[n] || 56; S[n] = [Math.round(m * A[n].w / Math.max(A[n].w, A[n].h)), Math.round(m * A[n].h / Math.max(A[n].w, A[n].h))]; }
})();
