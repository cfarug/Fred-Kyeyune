import {randomUUID} from 'crypto';

export async function POST(req){
  try {
    const b=await req.json();
    if(!b.name||!b.email||!b.phone||!b.crs||!Array.isArray(b.points)||b.points.length<3)
      return Response.json({error:'Please provide contact details, a coordinate system and at least three validated boundary points.'},{status:400});
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email))
      return Response.json({error:'Enter a valid email address.'},{status:400});
    if(b.boundaryConfirmed!==true)
      return Response.json({error:'Please confirm the displayed boundary before submitting.'},{status:400});
    if(b.points.some(p=>!Number.isFinite(p.lat)||!Number.isFinite(p.lng)||Math.abs(p.lat)>90||Math.abs(p.lng)>180))
      return Response.json({error:'Boundary coordinates are invalid.'},{status:400});
    const reference=`LW-TEST-${randomUUID().slice(0,8).toUpperCase()}`;
    return Response.json({ok:true,reference,status:'DEMO_ONLY_NOT_STORED',message:'A demonstration reference was generated. No personal details, files or monitoring records were saved.'},{status:201});
  } catch { return Response.json({error:'Invalid request.'},{status:400}); }
}
