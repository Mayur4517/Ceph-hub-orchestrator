// Additional S3 object management endpoints

// List objects in a bucket
router.get('/rgw/buckets/:bucketId/objects', async (req, res) => {
    try {
        const { bucketId } = req.params;
        const { prefix = '' } = req.query;
        const userId = req.currentUser.id;

        // Get bucket info
        const bucketResult = await pool.query(
            'SELECT b.bucket_name, u.access_key, u.secret_key, u.endpoint_url FROM user_rgw_buckets b ' +
            'JOIN user_rgw_users u ON b.rgw_user_id = u.id WHERE b.id = $1 AND u.user_id = $2',
            [bucketId, userId]
        );

        if (bucketResult.rows.length === 0) {
            return res.status(404).json({ error: 'Bucket not found' });
        }

        const { bucket_name, access_key, secret_key, endpoint_url } = bucketResult.rows[0];

        // Use AWS SDK to list objects
        const { S3Client, ListObjectsV2Command } = require('@aws-sdk/client-s3');

        const s3Client = new S3Client({
            endpoint: endpoint_url,
            region: 'default',
            credentials: {
                accessKeyId: access_key,
                secretAccessKey: secret_key
            },
            forcePathStyle: true
        });

        const command = new ListObjectsV2Command({
            Bucket: bucket_name,
            Prefix: prefix,
            Delimiter: '/'
        });

        const response = await s3Client.send(command);

        // Format objects
        const objects = [];

        // Add folders (common prefixes)
        if (response.CommonPrefixes) {
            response.CommonPrefixes.forEach(p => {
                objects.push({
                    key: p.Prefix,
                    type: 'folder',
                    size: 0,
                    last_modified: null
                });
            });
        }

        // Add files
        if (response.Contents) {
            response.Contents.forEach(obj => {
                if (obj.Key !== prefix) { // Don't include the prefix itself
                    objects.push({
                        key: obj.Key,
                        type: 'file',
                        size: obj.Size,
                        last_modified: obj.LastModified
                    });
                }
            });
        }

        res.json({
            objects,
            prefix,
            truncated: response.IsTruncated || false
        });

    } catch (err) {
        console.error('List objects error:', err);
        res.status(500).json({ error: err.message });
    }
});

// Upload object to bucket
router.post('/rgw/buckets/:bucketId/upload', async (req, res) => {
    try {
        const { bucketId } = req.params;
        const userId = req.currentUser.id;

        if (!req.files || !req.files.file) {
            return res.status(400).json({ error: 'No file provided' });
        }

        const file = req.files.file;
        const key = req.body.key || file.name;

        // Get bucket info
        const bucketResult = await pool.query(
            'SELECT b.bucket_name, u.access_key, u.secret_key, u.endpoint_url FROM user_rgw_buckets b ' +
            'JOIN user_rgw_users u ON b.rgw_user_id = u.id WHERE b.id = $1 AND u.user_id = $2',
            [bucketId, userId]
        );

        if (bucketResult.rows.length === 0) {
            return res.status(404).json({ error: 'Bucket not found' });
        }

        const { bucket_name, access_key, secret_key, endpoint_url } = bucketResult.rows[0];

        // Use AWS SDK to upload
        const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

        const s3Client = new S3Client({
            endpoint: endpoint_url,
            region: 'default',
            credentials: {
                accessKeyId: access_key,
                secretAccessKey: secret_key
            },
            forcePathStyle: true
        });

        const command = new PutObjectCommand({
            Bucket: bucket_name,
            Key: key,
            Body: file.data,
            ContentType: file.mimetype
        });

        await s3Client.send(command);

        res.json({
            message: 'File uploaded successfully',
            key,
            size: file.size
        });

    } catch (err) {
        console.error('Upload error:', err);
        res.status(500).json({ error: err.message });
    }
});

// Create folder (empty object with trailing slash)
router.post('/rgw/buckets/:bucketId/folder', async (req, res) => {
    try {
        const { bucketId } = req.params;
        const { prefix } = req.body;
        const userId = req.currentUser.id;

        if (!prefix || !prefix.endsWith('/')) {
            return res.status(400).json({ error: 'Invalid folder prefix' });
        }

        // Get bucket info
        const bucketResult = await pool.query(
            'SELECT b.bucket_name, u.access_key, u.secret_key, u.endpoint_url FROM user_rgw_buckets b ' +
            'JOIN user_rgw_users u ON b.rgw_user_id = u.id WHERE b.id = $1 AND u.user_id = $2',
            [bucketId, userId]
        );

        if (bucketResult.rows.length === 0) {
            return res.status(404).json({ error: 'Bucket not found' });
        }

        const { bucket_name, access_key, secret_key, endpoint_url } = bucketResult.rows[0];

        // Use AWS SDK to create folder
        const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

        const s3Client = new S3Client({
            endpoint: endpoint_url,
            region: 'default',
            credentials: {
                accessKeyId: access_key,
                secretAccessKey: secret_key
            },
            forcePathStyle: true
        });

        const command = new PutObjectCommand({
            Bucket: bucket_name,
            Key: prefix,
            Body: ''
        });

        await s3Client.send(command);

        res.json({ message: 'Folder created successfully', prefix });

    } catch (err) {
        console.error('Create folder error:', err);
        res.status(500).json({ error: err.message });
    }
});

// Delete object
router.delete('/rgw/buckets/:bucketId/objects/:key', async (req, res) => {
    try {
        const { bucketId, key } = req.params;
        const userId = req.currentUser.id;

        // Get bucket info
        const bucketResult = await pool.query(
            'SELECT b.bucket_name, u.access_key, u.secret_key, u.endpoint_url FROM user_rgw_buckets b ' +
            'JOIN user_rgw_users u ON b.rgw_user_id = u.id WHERE b.id = $1 AND u.user_id = $2',
            [bucketId, userId]
        );

        if (bucketResult.rows.length === 0) {
            return res.status(404).json({ error: 'Bucket not found' });
        }

        const { bucket_name, access_key, secret_key, endpoint_url } = bucketResult.rows[0];

        // Use AWS SDK to delete
        const { S3Client, DeleteObjectCommand } = require('@aws-sdk/client-s3');

        const s3Client = new S3Client({
            endpoint: endpoint_url,
            region: 'default',
            credentials: {
                accessKeyId: access_key,
                secretAccessKey: secret_key
            },
            forcePathStyle: true
        });

        const command = new DeleteObjectCommand({
            Bucket: bucket_name,
            Key: decodeURIComponent(key)
        });

        await s3Client.send(command);

        res.json({ message: 'Object deleted successfully' });

    } catch (err) {
        console.error('Delete object error:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
