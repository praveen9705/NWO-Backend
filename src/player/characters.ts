import { requireAdmin } from "../middleware/require-admin";
import { requireLeader } from "../leader/auth";
import { requirePlayer } from "./auth";

const fields = ["name","role","archetype","style","sa","trait1","trait2","trait3"];
const headers = {"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
function fail(error:string, status=400) {
  return Response.json({error},{status,headers});
}
function ok(data:object={}) {
  return Response.json({success:true,...data},{headers});
}

// The browser crops and re-encodes to a square JPEG. Reject other formats and dimensions.
function portrait(bytes:Uint8Array) {
  if(bytes.length>131072 || bytes[0]!==255 || bytes[1]!==216 ||
     bytes[bytes.length-2]!==255 || bytes[bytes.length-1]!==217) return false;
  let i=2;
  while(i+10<bytes.length && bytes[i]===255){
    const tag=bytes[i+1], size=256*bytes[i+2]+bytes[i+3];
    if(size<2 || i+2+size>bytes.length) return false;
    if(tag===192 || tag===194) return size>=11 && bytes[i+5]===1 && bytes[i+6]===0 &&
      bytes[i+7]===1 && bytes[i+8]===0;
    if(tag===218) return false;
    i+=2+size;
  }
  return false;
}

export async function characters(request:Request,env:Env) {
  const url=new URL(request.url);
  const route=url.pathname.match(/^\/api\/(admin|leader|player)\/characters(?:\/(abr|pvp|lineup|[1-9][0-9]*)(\/photo)?)?$/);
  if(!route) return fail("Unknown route",404);
  const [,scope,key,photo]=route;
  const player=scope==="player" ? await requirePlayer(request,env) : null;
  const editor=scope==="admin" ? (await requireAdmin(request,env))?.id :
    scope==="leader" ? (await requireLeader(request,env))?.user_id : null;
  if(!player && !editor) return fail("Please sign in again.",401);
  const db=env.DB;
  if(key==="abr"){
    if(!player || photo)return fail("Player access required",403);
    if(request.method!=="GET")return fail("Read only",405);
    const {results}=await db.prepare(`
      SELECT s.name AS stadium,l.mode,l.position,l.tier,c.id,c.name,c.role,
             (SELECT json_group_array(o.over_no) FROM abr_bowling_order o
              WHERE o.player_id=l.player_id AND o.stadium_id=l.stadium_id
              AND o.mode=l.mode AND o.position=l.position) AS overs,
             p.character_id IS NOT NULL AS has_photo
      FROM abr_stadiums s
      LEFT JOIN abr_lineup_slots l ON l.stadium_id=s.id AND l.player_id=?
      LEFT JOIN game_characters c ON c.id=l.character_id
      LEFT JOIN character_portraits p ON p.character_id=c.id
      WHERE s.active=1 ORDER BY l.mode,l.position
    `).bind(player.player_id).all<{stadium:string,mode:string|null,position:number|null,overs:string}>();
    return ok({stadium:results[0]?.stadium??null,slots:results.filter(r=>r.mode!==null).map(r=>({...r,overs:JSON.parse(r.overs)}))});
  }
  const id=Number(key);
  if(request.method==="GET" && !key){
    const {results}=await db.prepare(`
      SELECT c.id,c.name,c.role,c.archetype,c.style,c.sa,c.trait1,c.trait2,c.trait3,c.version,
             p.character_id IS NOT NULL AS has_photo
      FROM game_characters c LEFT JOIN character_portraits p ON p.character_id=c.id
      ORDER BY c.id
    `).all();
    const entries=player ? (await db.prepare("SELECT character_id,tier FROM player_lineup WHERE player_id=? ORDER BY position")
      .bind(player.player_id).all<{character_id:number,tier:string|null}>()).results : [];
    const tiers=player ? (await db.prepare("SELECT name FROM character_tiers ORDER BY sort_order").all<{name:string}>()).results.map(t=>t.name) : [];
    const raw=player && url.searchParams.get("pvp")==="1" ? await db.prepare("SELECT slots FROM player_pvp WHERE player_id=?").bind(player.player_id).first<string>("slots") : null;
    const pvp=raw?JSON.parse(raw):Array(11).fill(null);
    return ok({characters:results,pvp,lineup:entries.map(e=>e.character_id),grades:entries.map(e=>e.tier),tiers});
  }
  if(photo && !Number.isSafeInteger(id)) return fail("Invalid character");
  if(photo && request.method==="GET"){
    const image=await db.prepare("SELECT jpeg FROM character_portraits WHERE character_id=?").bind(id).first<ArrayBuffer | number[]>("jpeg");
    return image ? new Response(Array.isArray(image) ? new Uint8Array(image) : image,{headers:{...headers,"Content-Type":"image/jpeg"}}) : fail("No portrait",404);
  }
  if(request.method!=="PUT") return fail("Method not allowed",405);
  if(request.headers.get("Origin")!==url.origin) return fail("Origin not allowed",403);
  const type=request.headers.get("Content-Type")?.split(";")[0];
  if(key==="pvp" && !photo){
    if(!player)return fail("Player access required",403);
    if(type!=="application/json")return fail("JSON required",415);
    const body=await request.json<{slots?:({id:number,tier:string}|null)[]}>().catch(()=>null);
    const slots=body?.slots;
    if(!Array.isArray(slots)||slots.length!==11||slots.some(s=>s!==null&&(!Number.isSafeInteger(s?.id)||typeof s?.tier!=="string")))return fail("Invalid PVP slots.");
    const json=JSON.stringify(slots.map(s=>s&&({id:s.id,tier:s.tier})));
    const result=await db.prepare(`
      WITH picks AS (
        SELECT key AS pos,json_extract(value,'$.id') AS cid,json_extract(value,'$.tier') AS grade
        FROM json_each(?1) WHERE type='object'
      )
      INSERT INTO player_pvp(player_id,slots)
      SELECT ?2,?1 WHERE NOT EXISTS (
        SELECT 1 FROM picks p LEFT JOIN game_characters c ON c.id=p.cid
        WHERE c.id IS NULL OR CASE WHEN p.pos<6 THEN c.role NOT IN ('Opener','Middle-Order','Finisher','Universal')
        ELSE c.role NOT IN ('Wicket-Taker','Controller') END
      ) AND NOT EXISTS (
        SELECT 1 FROM picks p GROUP BY cid,grade HAVING count(*)>(
          SELECT count(*) FROM player_lineup l WHERE l.player_id=?2 AND l.character_id=p.cid AND l.tier=p.grade
        )
      )
      ON CONFLICT(player_id) DO UPDATE SET slots=excluded.slots
    `).bind(json,player.player_id).run();
    return result.meta.changes ? ok() : fail("Check your saved players, roles and available copies.",409);
  }
  if(key==="lineup" && !photo){
    if(!player) return fail("Player access required",403);
    if(type!=="application/json") return fail("JSON required",415);
    const body=await request.json<{entries?:{id:number,tier:string}[]}>().catch(()=>null);
    const entries=body?.entries;
    if(!Array.isArray(entries)) return fail("Refresh the player list before saving.");
    const tiers=new Set((await db.prepare("SELECT name FROM character_tiers").all<{name:string}>()).results.map(t=>t.name));
    const ids=new Set((await db.prepare("SELECT id FROM game_characters").all<{id:number}>()).results.map(c=>c.id));

    for(const e of entries){
      if(!e || !ids.has(e.id) || !tiers.has(e.tier))return fail("Choose a valid player and tier.");

    }
    const value=JSON.stringify(entries.map(e=>[e.id,e.tier]));
    await db.batch([
      db.prepare("DELETE FROM player_lineup WHERE player_id=?").bind(player.player_id),
      db.prepare("INSERT INTO player_lineup(player_id,position,character_id,tier) SELECT ?,key+1,json_extract(value,'$[0]'),json_extract(value,'$[1]') FROM json_each(?)")
        .bind(player.player_id,value)
    ]);
    return ok();
  }
  if(!editor) return fail("Admin or R5 required",403);
  if(!Number.isSafeInteger(id)) return fail("Invalid character");
  if(photo){
    if(type!=="image/jpeg") return fail("JPEG required",415);
    const length=Number(request.headers.get("Content-Length"));
    if(!length || length>131072) return fail("Portrait must be under 128 KiB.",413);
    const data=await request.arrayBuffer();
    if(!portrait(new Uint8Array(data))) return fail("Expected a 256 pixel square JPEG.");
    const result=await db.prepare(`
      INSERT INTO character_portraits(character_id,jpeg,updated_by)
      SELECT id,?,? FROM game_characters WHERE id=?
      ON CONFLICT(character_id) DO UPDATE SET jpeg=excluded.jpeg,
      updated_by=excluded.updated_by,updated_at=CURRENT_TIMESTAMP
    `).bind(data,editor,id).run();
    return result.meta.changes ? ok() : fail("Unknown character",404);
  }
  if(type!=="application/json") return fail("JSON required",415);
  const body=await request.json<Record<string,unknown>>().catch(()=>null);
  if(!body || typeof body.version!=="number" || !Number.isSafeInteger(body.version)) return fail("Missing version.");
  const values=fields.map(k=>typeof body[k]==="string" ? String(body[k]).trim() : "");
  if(values.some(v=>!v || v.length>120)) return fail("Each field requires 1 to 120 characters.");
  const change=await db.prepare(`
    UPDATE game_characters SET name=?,role=?,archetype=?,style=?,sa=?,trait1=?,trait2=?,trait3=?,
      version=version+1,updated_by=?,updated_at=CURRENT_TIMESTAMP
    WHERE id=? AND version=? AND NOT EXISTS(SELECT 1 FROM game_characters WHERE name=? AND id<>?)
  `).bind(...values,editor,id,body.version,values[0],id).run();
  return change.meta.changes ? ok() : fail("Duplicate name or newer edit. Reload the catalog.",409);
}
