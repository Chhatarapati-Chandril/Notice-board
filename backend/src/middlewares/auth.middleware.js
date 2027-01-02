import jwt from "jsonwebtoken";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { assertAdminSession } from "../services/adminMfa.service.js";

function sessionExpired(message) {
  const error = new ApiError(401,message);
  error.code = "SESSION_EXPIRED";
  return error;
}
export const requireAuth=asyncHandler(async(req,_res,next)=>{
  const token=req.cookies?.accessToken;
  if(!token) throw sessionExpired("Authentication required");
  let decoded;
  try { decoded=jwt.verify(token,process.env.ACCESS_TOKEN_SECRET); }
  catch { throw sessionExpired("Invalid or expired access token"); }
  if(decoded.role==="ADMIN") await assertAdminSession(decoded);
  req.user={id:decoded.userId,role:decoded.role,
    ...(decoded.role==="ADMIN"?{adminVersion:decoded.adminVersion,adminMethod:decoded.adminMethod}:{})};
  next();
});
