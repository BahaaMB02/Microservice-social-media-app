const logger = require("../utils/logger");
const jwt = require("jsonwebtoken");

const validateToken=(req,res,next)=>{
   const authHeader=req.headers['authorization']; 
   const token=authHeader && authHeader.split(' ')[1];

   if(!token){
    logger.warn('Access Token Missing in Request');
         return res.status(401).json({
            success:false,
            message:'Access Token Required'
        });
    }

    jwt.verify(token,process.env.JWT_SECRET,(err,user)=>{
        if(err){
            logger.warn('Invalid Access Token');
            return res.status(401).json({
                success:false,
                message:'Invalid Access Token'
            });
        }  
        req.user=user;
        next();
    });
}

module.exports={validateToken};