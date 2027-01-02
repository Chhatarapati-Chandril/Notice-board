import jwt from "jsonwebtoken";
import asyncHandler from "../utils/asyncHandler.js";
import { assertAdminSession } from "../services/adminMfa.service.js";

export const optionalAuth=asyncHandler(async(req,_res,next)=>{
  const token=req.cookies?.accessToken;
  req.user=null;
  if(!token) return next();
  try {
    const decoded=jwt.verify(token,process.env.ACCESS_TOKEN_SECRET);
    if(decoded.role==="ADMIN") await assertAdminSession(decoded);
    req.user={id:decoded.userId,role:decoded.role,
      ...(decoded.role==="ADMIN"?{adminVersion:decoded.adminVersion,adminMethod:decoded.adminMethod}:{})};
  } catch { /* Invalid or unavailable administrator policy: anonymous only. */ }
  next();
});
