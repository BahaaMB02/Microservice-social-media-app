const logger = require('../utils/logger');
const Post = require('../models/Post');
const { validateCreatePost } = require('../utils/validation');
const { publishEvent } = require('../utils/rabbitmq');

async function invalidatePostCache(req,input) {
   
    const postCacheKey=`post:${input}`;
    await req.redisClient.del(postCacheKey);

   const keys = await req.redisClient.keys('posts:*');
   if(keys.length > 0) {
      await req.redisClient.del(keys);
   }
}

const createPost = async (req, res) => {
    try{
        logger.info(`Create Post called by User: ${req.user.userId}`) ;
        //validate input
        const {error}=validateCreatePost(req.body);
        if(error){
            const message = error.details.map(d => d.message).join(', ');
            logger.warn(`Validation Error: ${JSON.stringify(message).replace(/['"]+/g, '')}`);
            return res.status(400).json({
                success:false,
                message: message.replace(/['"]+/g, '')
            });
        }
        const {content, mediaIds } = req.body;
        const newPost=new Post({
            user:req.user.userId,
            content,
            mediaIds: mediaIds || []
        })

        await newPost.save();

        await publishEvent('post.created',{
            postId:newPost._id,
            userId:newPost.user.toString(),
            content:newPost.content,
            createdAt:newPost.createdAt
        })

        
        await invalidatePostCache(req,newPost._id.toString());
        logger.info(`Post created with ID: ${newPost._id} by User: ${req.user.userId}`);
        res.status(201).json({
            sucess: true,
            message: 'Post created successfully',
        })

    }catch(error){
        logger.error('Error creating post: ', error);
        res.status(500).json({ message: 'Error creating post' });
    }
}

const getAllPosts = async (req, res) => {
    try{
        const page= parseInt(req.query.page) || 1;
        const limit= parseInt(req.query.limit) || 10;
        const startIndex=(page-1)*limit;

        const cacheKey=`posts:page:${page}:limit:${limit}`;
        const cachedPosts=await req.redisClient.get(cacheKey);
        if(cachedPosts){
          return res.json(JSON.parse(cachedPosts));
        }
        const posts=await Post.find()
        .sort({ createdAt: -1 })
        .skip(startIndex)
        .limit(limit)
        
        const totalPosts=await Post.countDocuments();
        const result={
            posts,
            currrentPage: page,
            totalPages: Math.ceil(totalPosts/limit),
            totalPosts: totalPosts
        }

        //save your result to redis cache for 5 minutes
        await req.redisClient.setex(cacheKey,300,JSON.stringify(result));

        res.json(result);

    }catch(error){
        logger.error('Error fetching posts: ', error);
        res.status(500).json({ message: 'Error fetching posts' });
    }
}

const getPost = async (req, res) => {
    try{
        const postId=req.params.id;
        const cacheKey=`post:${postId}`;
        const cachedPost=await req.redisClient.get(cacheKey);
        if(cachedPost){
          return res.json(JSON.parse(cachedPost));
        }

        const post=await Post.findById(postId);
        if(!post){
            logger.warn(`Post not found with ID: ${postId}`);
            return res.status(404)
            .json({
                success:false,
                message: 'Post not found'
            });
        }
        
        //save post to redis cache for 1 hour
        await req.redisClient.setex(cacheKey,3600,JSON.stringify(post));
        res.status(200).json(post);   
        
    }catch(error){
        logger.error('Error fetching post by Id: ', error);
        res.status(500).json({ message: 'Error fetching post by Id' });
    }
}

const updatePost = async (req, res) => {
    
    try{
        logger.info(`Updater Post called by User: ${req.user.userId}`) ;
        //validate input
        const {error}=validateCreatePost(req.body);
        if(error){
            const message = error.details.map(d => d.message).join(', ');
            logger.warn(`Validation Error: ${JSON.stringify(message).replace(/['"]+/g, '')}`);
            return res.status(400).json({
                success:false,
                message: message.replace(/['"]+/g, '')
            });
        }
        const postId=req.params.id;
        const {content, mediaIds } = req.body;
        const post=await Post.findByIdAndUpdate(postId,{
            content,
            mediaIds: mediaIds || []
        },{new:true});
        if(!post){
            logger.warn(`Post not found for update with ID: ${postId}`);
            return res.status(404)
            .json({
                success:false,
                message: 'Post not found'
            });
        }
        await invalidatePostCache(req,postId);
        logger.info(`Post updated with ID: ${postId}`);
        res.status(200).json({
            success:true,
            message:'Post updated successfully',
            post
        });

    }catch(error){
        logger.error('Error updating post: ', error);
        res.status(500).json({ message: 'Error updating post' });
    }

}

const deletePost = async (req, res) => {
    try{
        const post=await Post.findOneAndDelete({
            _id: req.params.id,
            user: req.user.userId
        })
        const postId=req.params.id;
        if(!post){
            logger.warn(`Post not found for deletion with ID: ${postId}`);
            return res.status(404)
            .json({
                success:false,
                message: 'Post not found'
            });
        }
        
        //publish post delete method
        await publishEvent('post.deleted',{
            postId: post._id.toString(),
            userId: req.user.userId,
            mediaIds: post.mediaIds

        })

        await invalidatePostCache(req,postId);
        logger.info(`Post deleted with ID: ${postId}`);
        res.status(200).json({
            success:true,
            message:'Post deleted successfully'
        });
    }catch(error){
        logger.error('Error deleting post: ', error);
        res.status(500).json({ message: 'Error deleting post' });
    }
}

module.exports = {
    createPost,
    getAllPosts,
    getPost,
    updatePost,
    deletePost
}