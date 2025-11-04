const logger = require('../utils/logger');

const authenticateRequest=(req,res,next)=>{
    const userId=req.header('x-user-id');
    if(!userId){
        logger.warn('Access attempt without user id');
        return  res.status(401).json({
            success:false,
            message:'Unauthorized: No user ID provided'
        });
    }
    req.user={userId};
    next();
}



module.exports={authenticateRequest};