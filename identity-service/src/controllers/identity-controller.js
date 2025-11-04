const User=require('../models/User')
const logger=require('../utils/logger')
const { validateRegistration , validateLogin}=require('../utils/validation');
const generateToken=require('../utils/generateToken')
const RefreshToken=require('../models/RefreshToken');

//register user
const registerUser= async (req,res)=>{
    logger.info('Register User called');
    try {

        //validate input
        const {error}=validateRegistration(req.body);
        if(error){
            const message = error.details.map(d => d.message).join(', ');
            logger.warn(`Validation Error: ${JSON.stringify(message).replace(/['"]+/g, '')}`);
            return res.status(400).json({
                success:false,
                message: message.replace(/['"]+/g, '')
            });
        }

        const {username,email,password}=req.body;
        let user=await User.findOne({
            $or:[
                {username},
                {email}
            ]
        })

        if(user){
            logger.warn('User already exists');
            return res.status(400).json({
                success:false,
                message: error.details[0].message
            });
        }

        user=new User({username,email,password});
        await user.save();

        logger.warn('User registered successfully',user._id);

        const {accessToken,refreshToken}=await generateToken(user);

        res.status(201).json({
            success:true,
            message:'User registered successfully',
            accessToken,
            refreshToken
        })
         
        
    } catch (error) {

        logger.error('Error in registerUser:', error);
        res.status(error.status || 500).json({
            message: error.message || 'Internal Server Error' 
        });
    }
}

//login user
const loginUser=async(req,res)=>{
    logger.info('Login User called');
    try {
      //validate input
        const {error}=validateLogin(req.body);
        if(error){
            const message = error.details.map(d => d.message).join(', ');
            logger.warn(`Validation Error: ${JSON.stringify(message).replace(/['"]+/g, '')}`);
            return res.status(400).json({
                success:false,
                message: message.replace(/['"]+/g, '')
            });
        }

        const {email,password}=req.body;
        const user=await User.findOne({email});
         
        if(!user)
        {
            logger.warn('Invalied user')
            return res.status(400).json({
                success:false,
                message:'Invalied credintials'
            })
        }

        //valied password
        const isMatch=await user.comparePassword(password);
        if(!isMatch)
        {
            logger.warn('Invalied password')
            return res.status(400).json({
                success:false,
                message:'Invalied password'
            })
        }
        
        const {accessToken,refreshToken}=await generateToken(user);

        res.status(200).json({
            success:true,
            message:'User login successfully',
            userId:user._id,
            accessToken,
            refreshToken
        })

    } catch (error) {
        logger.error('Error in loginUser:', error);
        res.status(error.status || 500).json({
            message: error.message || 'Internal Server Error' 
        });
    }
}

//refresh token
const refreshTokenController=async(req,res)=>{
    logger.info('Refresh Token called');
    try{
        const {refreshToken}=req.body;
        if(!refreshToken)
        {
            logger.warn('No refresh token provided');
            return res.status(400).json({
                success:false,
                message:'No refresh token provided'
            })
        }

      const storedToken=await RefreshToken.findOne({token:refreshToken}); 
      if(!storedToken || storedToken.expiresAt < new Date() )
        {
           logger.warn('Invalid or expired refresh token');
              return res.status(401).json({
                    success:false,
                    message:'Invalid or expired refresh token'
                })
        } 

        const user=await User.findById(storedToken.user);
        if(!user)
        {
            logger.warn('User not found for the provided refresh token');
            return res.status(401).json({
                success:false,
                message:'User not found for the provided refresh token'
            })
        }

        const {accessToken:newAccessToken,refreshToken:newRefreshToken}=await generateToken(user);
        
        await RefreshToken.deleteOne({_id:storedToken._id})
        
        res.status(200).json({
            success:true,
            accessToken:newAccessToken,
            refreshToken:newRefreshToken
        }) 

    } catch (error) {
        logger.error('Error in refresh token:', error);
        res.status(error.status || 500).json({
            message: error.message || 'Internal Server Error' 
        });
    }
}

//logout user

const logoutUser=async(req,res)=>{
    logger.info('Logout User called');
    try{

        const {refreshToken}=req.body;
        if(!refreshToken)
        {
            logger.warn('No refresh token provided');
            return res.status(400).json({
                success:false,
                message:'No refresh token provided'
            })
        }
        
        await RefreshToken.deleteOne({token:refreshToken});
        logger.info('Refresh token deleted for logout');
        res.status(200).json({
            success:true,
            message:'User logged out successfully'
        })


    }catch (error) {
        logger.error('Error in logout:', error);
        res.status(error.status || 500).json({
            message: error.message || 'Internal Server Error' 
        });
    }
}


module.exports={
    registerUser,
    loginUser,
    refreshTokenController,
    logoutUser
}