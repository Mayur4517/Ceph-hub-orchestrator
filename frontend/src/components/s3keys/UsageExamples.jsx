import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Tabs,
  Tab,
  IconButton,
  Button,
  Tooltip,
  Alert,
} from '@mui/material';
import {
  ContentCopy as CopyIcon,
  Check as CheckIcon,
  Terminal as TerminalIcon,
  Code as CodeIcon,
} from '@mui/icons-material';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

const UsageExamples = ({ accessKey, endpoint, projectName }) => {
  const [activeTab, setActiveTab] = useState(0);
  const [copiedIndex, setCopiedIndex] = useState(null);

  const handleCopy = async (text, index) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const examples = [
    {
      title: 'AWS CLI',
      icon: <TerminalIcon />,
      language: 'bash',
      code: `# Configure AWS CLI profile
aws configure --profile ${projectName.toLowerCase().replace(/\s+/g, '-')}
# Enter your access key and secret key when prompted

# List buckets
aws s3 ls --endpoint-url ${endpoint}

# Create a bucket
aws s3 mb s3://my-bucket --endpoint-url ${endpoint}

# Upload a file
aws s3 cp file.txt s3://my-bucket/ --endpoint-url ${endpoint}

# Download a file
aws s3 cp s3://my-bucket/file.txt downloaded-file.txt --endpoint-url ${endpoint}

# Sync directory
aws s3 sync ./local-dir s3://my-bucket/remote-dir --endpoint-url ${endpoint}`,
      install: 'pip install awscli',
    },
    {
      title: 'Python (boto3)',
      icon: <CodeIcon />,
      language: 'python',
      code: `import boto3
from botocore.client import Config

# Create S3 client
s3 = boto3.client(
    's3',
    aws_access_key_id='${accessKey || 'YOUR_ACCESS_KEY'}',
    aws_secret_access_key='YOUR_SECRET_KEY',
    endpoint_url='${endpoint}',
    region_name='us-east-1',
    config=Config(signature_version='s3v4')
)

# List all buckets
response = s3.list_buckets()
print('Existing buckets:')
for bucket in response['Buckets']:
    print(f'  {bucket["Name"]}')

# Create a bucket
s3.create_bucket(Bucket='my-bucket')

# Upload a file
s3.upload_file('local-file.txt', 'my-bucket', 'remote-file.txt')

# Download a file
s3.download_file('my-bucket', 'remote-file.txt', 'downloaded-file.txt')

# Upload with metadata
s3.put_object(
    Bucket='my-bucket',
    Key='object-key',
    Body=b'file content',
    Metadata={'custom-meta': 'value'}
)

# List objects in bucket
objects = s3.list_objects_v2(Bucket='my-bucket')
for obj in objects.get('Contents', []):
    print(f'  {obj["Key"]} - {obj["Size"]} bytes')`,
      install: 'pip install boto3',
    },
    {
      title: 'Node.js (AWS SDK v3)',
      icon: <CodeIcon />,
      language: 'javascript',
      code: `import { 
  S3Client, 
  ListBucketsCommand,
  CreateBucketCommand,
  PutObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command 
} from '@aws-sdk/client-s3';
import { readFileSync, writeFileSync } from 'fs';

// Create S3 client
const s3Client = new S3Client({
  credentials: {
    accessKeyId: '${accessKey || 'YOUR_ACCESS_KEY'}',
    secretAccessKey: 'YOUR_SECRET_KEY',
  },
  endpoint: '${endpoint}',
  region: 'us-east-1',
  forcePathStyle: true,
});

// List buckets
const listBuckets = async () => {
  const command = new ListBucketsCommand({});
  const response = await s3Client.send(command);
  console.log('Buckets:', response.Buckets);
};

// Create bucket
const createBucket = async (bucketName) => {
  const command = new CreateBucketCommand({ Bucket: bucketName });
  await s3Client.send(command);
  console.log(\`Bucket \${bucketName} created\`);
};

// Upload file
const uploadFile = async (bucketName, key, filePath) => {
  const fileContent = readFileSync(filePath);
  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    Body: fileContent,
  });
  await s3Client.send(command);
  console.log(\`File uploaded to \${bucketName}/\${key}\`);
};

// Download file
const downloadFile = async (bucketName, key, savePath) => {
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: key,
  });
  const response = await s3Client.send(command);
  const data = await response.Body.transformToByteArray();
  writeFileSync(savePath, data);
  console.log(\`File downloaded to \${savePath}\`);
};

// List objects
const listObjects = async (bucketName) => {
  const command = new ListObjectsV2Command({ Bucket: bucketName });
  const response = await s3Client.send(command);
  console.log('Objects:', response.Contents);
};

// Run examples
await listBuckets();
await createBucket('my-bucket');
await uploadFile('my-bucket', 'file.txt', './local-file.txt');`,
      install: 'npm install @aws-sdk/client-s3',
    },
    {
      title: 'Go (AWS SDK)',
      icon: <CodeIcon />,
      language: 'go',
      code: `package main

import (
    "bytes"
    "fmt"
    "log"
    "os"

    "github.com/aws/aws-sdk-go/aws"
    "github.com/aws/aws-sdk-go/aws/credentials"
    "github.com/aws/aws-sdk-go/aws/session"
    "github.com/aws/aws-sdk-go/service/s3"
)

func main() {
    // Create session
    sess, err := session.NewSession(&aws.Config{
        Credentials: credentials.NewStaticCredentials(
            "${accessKey || 'YOUR_ACCESS_KEY'}",
            "YOUR_SECRET_KEY",
            "",
        ),
        Endpoint:         aws.String("${endpoint}"),
        Region:           aws.String("us-east-1"),
        S3ForcePathStyle: aws.Bool(true),
    })
    if err != nil {
        log.Fatal(err)
    }

    // Create S3 client
    svc := s3.New(sess)

    // List buckets
    result, err := svc.ListBuckets(nil)
    if err != nil {
        log.Fatal(err)
    }
    fmt.Println("Buckets:")
    for _, bucket := range result.Buckets {
        fmt.Printf("  %s\\n", *bucket.Name)
    }

    // Create bucket
    _, err = svc.CreateBucket(&s3.CreateBucketInput{
        Bucket: aws.String("my-bucket"),
    })
    if err != nil {
        log.Fatal(err)
    }

    // Upload object
    content := []byte("Hello, S3!")
    _, err = svc.PutObject(&s3.PutObjectInput{
        Bucket: aws.String("my-bucket"),
        Key:    aws.String("hello.txt"),
        Body:   bytes.NewReader(content),
    })
    if err != nil {
        log.Fatal(err)
    }
    fmt.Println("File uploaded successfully")
}`,
      install: 'go get github.com/aws/aws-sdk-go',
    },
  ];

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', p: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
          <TerminalIcon sx={{ mr: 1, color: 'primary.main' }} />
          <Typography variant="h6" fontWeight={600}>
            SDK Usage Examples
          </Typography>
        </Box>

        <Alert severity="info" sx={{ mb: 2 }}>
          Replace <strong>YOUR_SECRET_KEY</strong> with your actual secret key from above.
        </Alert>

        <Tabs
          value={activeTab}
          onChange={(e, newValue) => setActiveTab(newValue)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}
        >
          {examples.map((example, index) => (
            <Tab
              key={index}
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {example.icon}
                  {example.title}
                </Box>
              }
            />
          ))}
        </Tabs>

        <Box sx={{ flexGrow: 1, overflow: 'auto' }}>
          {examples.map((example, index) => (
            <Box
              key={index}
              role="tabpanel"
              hidden={activeTab !== index}
              sx={{ height: '100%' }}
            >
              {activeTab === index && (
                <Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Typography variant="body2" color="text.secondary">
                      Install: <code style={{ 
                        backgroundColor: 'rgba(0,0,0,0.05)', 
                        padding: '2px 6px', 
                        borderRadius: 4,
                        fontFamily: 'monospace'
                      }}>{example.install}</code>
                    </Typography>
                    <Tooltip title={copiedIndex === index ? 'Copied!' : 'Copy code'}>
                      <IconButton
                        size="small"
                        onClick={() => handleCopy(example.code, index)}
                        color={copiedIndex === index ? 'success' : 'default'}
                      >
                        {copiedIndex === index ? <CheckIcon /> : <CopyIcon />}
                      </IconButton>
                    </Tooltip>
                  </Box>
                  
                  <Box sx={{ 
                    borderRadius: 1, 
                    overflow: 'hidden',
                    '& pre': { 
                      margin: 0,
                      fontSize: '0.85rem',
                    }
                  }}>
                    <SyntaxHighlighter
                      language={example.language}
                      style={vscDarkPlus}
                      customStyle={{
                        margin: 0,
                        borderRadius: 8,
                        maxHeight: '500px',
                      }}
                    >
                      {example.code}
                    </SyntaxHighlighter>
                  </Box>
                </Box>
              )}
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
};

export default UsageExamples;
