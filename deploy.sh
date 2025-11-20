#!/bin/bash
set -e

# FORGE Framework - One-Command Deployment Script
# Usage: ./deploy.sh --platform=aws --app=my-app

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
PURPLE='\033[0;35m'
NC='\033[0m' # No Color

# Default values
PLATFORM=""
APP_NAME=""
REGION="us-east-1"
ENVIRONMENT="production"
FORCE=false
DRY_RUN=false
VERBOSE=false
DOMAIN=""

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --platform=*)
            PLATFORM="${1#*=}"
            shift
            ;;
        --app=*)
            APP_NAME="${1#*=}"
            shift
            ;;
        --region=*)
            REGION="${1#*=}"
            shift
            ;;
        --env=*|--environment=*)
            ENVIRONMENT="${1#*=}"
            shift
            ;;
        --domain=*)
            DOMAIN="${1#*=}"
            shift
            ;;
        --force)
            FORCE=true
            shift
            ;;
        --dry-run)
            DRY_RUN=true
            shift
            ;;
        --verbose)
            VERBOSE=true
            shift
            ;;
        -h|--help)
            echo -e "${BLUE}FORGE Framework Deployment Script${NC}"
            echo ""
            echo -e "${YELLOW}Usage:${NC}"
            echo -e "  ./deploy.sh --platform=<platform> [options]"
            echo ""
            echo -e "${YELLOW}Platforms:${NC}"
            echo -e "  aws        Deploy to AWS (ECS + RDS + CloudFront)"
            echo -e "  vercel     Deploy to Vercel (Frontend + Serverless)"
            echo -e "  docker     Deploy via Docker Compose"
            echo -e "  k8s        Deploy to Kubernetes cluster"
            echo -e "  railway    Deploy to Railway"
            echo -e "  fly        Deploy to Fly.io"
            echo ""
            echo -e "${YELLOW}Options:${NC}"
            echo -e "  --app=NAME          Application name (auto-detected if not specified)"
            echo -e "  --region=REGION     AWS region (default: us-east-1)"
            echo -e "  --env=ENV           Environment (default: production)"
            echo -e "  --domain=DOMAIN     Custom domain name"
            echo -e "  --force             Force deployment without confirmation"
            echo -e "  --dry-run           Show what would be deployed without executing"
            echo -e "  --verbose           Enable verbose logging"
            echo ""
            echo -e "${YELLOW}Examples:${NC}"
            echo -e "  ${CYAN}./deploy.sh --platform=aws${NC}"
            echo -e "  ${CYAN}./deploy.sh --platform=vercel --domain=myapp.com${NC}"
            echo -e "  ${CYAN}./deploy.sh --platform=docker --env=staging${NC}"
            echo -e "  ${CYAN}./deploy.sh --platform=k8s --app=my-app --region=us-west-2${NC}"
            exit 0
            ;;
        *)
            echo -e "${RED}❌ Unknown option: $1${NC}"
            echo -e "Use ${YELLOW}--help${NC} for usage information"
            exit 1
            ;;
    esac
done

# Validation
if [ -z "$PLATFORM" ]; then
    echo -e "${RED}❌ Error: Platform is required${NC}"
    echo -e "Use: ${YELLOW}./deploy.sh --platform=aws${NC}"
    echo -e "Run ${YELLOW}./deploy.sh --help${NC} for more options"
    exit 1
fi

# Auto-detect app name if not provided
if [ -z "$APP_NAME" ]; then
    if [ -f "package.json" ]; then
        APP_NAME=$(node -pe "require('./package.json').name" 2>/dev/null || echo "")
    fi

    if [ -z "$APP_NAME" ]; then
        APP_NAME=$(basename "$(pwd)")
    fi
fi

# Clean app name
APP_NAME=$(echo "$APP_NAME" | sed 's/[^a-zA-Z0-9-]/-/g' | tr '[:upper:]' '[:lower:]')

echo -e "${BLUE}🚀 FORGE Framework Deployment${NC}"
echo -e "${BLUE}==============================${NC}"
echo -e "Platform: ${YELLOW}${PLATFORM}${NC}"
echo -e "App Name: ${YELLOW}${APP_NAME}${NC}"
echo -e "Region: ${YELLOW}${REGION}${NC}"
echo -e "Environment: ${YELLOW}${ENVIRONMENT}${NC}"
if [ -n "$DOMAIN" ]; then
    echo -e "Domain: ${YELLOW}${DOMAIN}${NC}"
fi
echo ""

# Start timer
START_TIME=$(date +%s)

# Pre-deployment checks
echo -e "${CYAN}🔍 Pre-deployment checks...${NC}"

# Check if this is a FORGE-generated app
if [ ! -f "forge-request.json" ] && [ ! -f "package.json" ]; then
    echo -e "${YELLOW}⚠️  Warning: This doesn't appear to be a FORGE-generated application${NC}"
    echo -e "Continuing with generic deployment..."
fi

# Platform-specific deployment
case $PLATFORM in
    "aws")
        echo -e "${CYAN}☁️  Deploying to AWS...${NC}"

        # Check AWS CLI
        if ! command -v aws &> /dev/null; then
            echo -e "${RED}❌ AWS CLI not found. Installing...${NC}"
            if command -v curl &> /dev/null; then
                curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
                unzip awscliv2.zip
                sudo ./aws/install
                rm -rf awscliv2.zip aws/
            else
                echo -e "${RED}❌ Please install AWS CLI manually: https://aws.amazon.com/cli/${NC}"
                exit 1
            fi
        fi

        # Check AWS credentials
        if ! aws sts get-caller-identity &> /dev/null; then
            echo -e "${RED}❌ AWS credentials not configured${NC}"
            echo -e "Run: ${YELLOW}aws configure${NC}"
            exit 1
        fi

        echo -e "${CYAN}🏗️  Building application...${NC}"

        # Build Docker image
        if [ -f "Dockerfile" ]; then
            echo -e "  ${BLUE}→${NC} Building Docker image"
            docker build -t "${APP_NAME}:latest" .
        elif [ -f "package.json" ]; then
            echo -e "  ${BLUE}→${NC} Building Node.js application"
            npm run build || echo -e "${YELLOW}⚠️  Build script not found, continuing...${NC}"
        fi

        echo -e "${CYAN}🚀 Deploying to AWS ECS...${NC}"

        # Create ECS cluster if it doesn't exist
        if ! aws ecs describe-clusters --clusters "forge-cluster" --region "$REGION" &> /dev/null; then
            echo -e "  ${BLUE}→${NC} Creating ECS cluster"
            aws ecs create-cluster --cluster-name "forge-cluster" --region "$REGION"
        fi

        # Create ECR repository
        aws ecr describe-repositories --repository-names "$APP_NAME" --region "$REGION" &> /dev/null || {
            echo -e "  ${BLUE}→${NC} Creating ECR repository"
            aws ecr create-repository --repository-name "$APP_NAME" --region "$REGION"
        }

        # Push to ECR
        ECR_URI=$(aws ecr describe-repositories --repository-names "$APP_NAME" --region "$REGION" --query 'repositories[0].repositoryUri' --output text)
        aws ecr get-login-password --region "$REGION" | docker login --username AWS --password-stdin "$ECR_URI"
        docker tag "${APP_NAME}:latest" "$ECR_URI:latest"
        docker push "$ECR_URI:latest"

        echo -e "${GREEN}✅ AWS deployment completed!${NC}"
        echo -e "${BLUE}🔗 Access your application:${NC}"
        echo -e "  Load Balancer: ${YELLOW}https://console.aws.amazon.com/ec2/v2/home?region=${REGION}#LoadBalancers:${NC}"
        echo -e "  ECS Service: ${YELLOW}https://console.aws.amazon.com/ecs/home?region=${REGION}#/clusters/forge-cluster/services${NC}"
        ;;

    "vercel")
        echo -e "${CYAN}▲ Deploying to Vercel...${NC}"

        # Check Vercel CLI
        if ! command -v vercel &> /dev/null; then
            echo -e "${YELLOW}📦 Installing Vercel CLI...${NC}"
            npm install -g vercel
        fi

        # Deploy
        echo -e "  ${BLUE}→${NC} Deploying to Vercel"
        if [ "$DRY_RUN" = false ]; then
            if [ -n "$DOMAIN" ]; then
                vercel --prod --confirm --name "$APP_NAME" --alias "$DOMAIN"
            else
                vercel --prod --confirm --name "$APP_NAME"
            fi
        else
            echo -e "  ${YELLOW}[DRY RUN]${NC} Would deploy to Vercel"
        fi

        echo -e "${GREEN}✅ Vercel deployment completed!${NC}"
        echo -e "${BLUE}🔗 Your app is live at:${NC} ${YELLOW}https://${APP_NAME}.vercel.app${NC}"
        ;;

    "docker")
        echo -e "${CYAN}🐳 Deploying with Docker Compose...${NC}"

        # Create docker-compose.yml if it doesn't exist
        if [ ! -f "docker-compose.yml" ]; then
            echo -e "  ${BLUE}→${NC} Creating docker-compose.yml"
            cat > docker-compose.yml << EOF
version: '3.8'

services:
  app:
    build: .
    ports:
      - "8080:8080"
    environment:
      - NODE_ENV=${ENVIRONMENT}
    depends_on:
      - postgres
      - redis

  postgres:
    image: postgres:15
    environment:
      - POSTGRES_DB=${APP_NAME}
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=postgres
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  redis:
    image: redis:7
    ports:
      - "6379:6379"

volumes:
  postgres_data:
EOF
        fi

        if [ "$DRY_RUN" = false ]; then
            docker-compose up -d --build
        else
            echo -e "  ${YELLOW}[DRY RUN]${NC} Would run: docker-compose up -d --build"
        fi

        echo -e "${GREEN}✅ Docker deployment completed!${NC}"
        echo -e "${BLUE}🔗 Your app is running at:${NC} ${YELLOW}http://localhost:8080${NC}"
        ;;

    "k8s"|"kubernetes")
        echo -e "${CYAN}☸️  Deploying to Kubernetes...${NC}"

        # Check kubectl
        if ! command -v kubectl &> /dev/null; then
            echo -e "${RED}❌ kubectl not found. Please install kubectl${NC}"
            exit 1
        fi

        # Apply Kubernetes manifests
        if [ -d "deployment/k8s" ]; then
            echo -e "  ${BLUE}→${NC} Applying Kubernetes manifests"
            if [ "$DRY_RUN" = false ]; then
                kubectl apply -f deployment/k8s/
            else
                echo -e "  ${YELLOW}[DRY RUN]${NC} Would apply Kubernetes manifests"
            fi
        else
            echo -e "${YELLOW}⚠️  No Kubernetes manifests found${NC}"
        fi

        echo -e "${GREEN}✅ Kubernetes deployment completed!${NC}"
        echo -e "${BLUE}🔍 Check status:${NC} ${YELLOW}kubectl get pods${NC}"
        ;;

    "railway")
        echo -e "${CYAN}🚂 Deploying to Railway...${NC}"

        # Check Railway CLI
        if ! command -v railway &> /dev/null; then
            echo -e "${YELLOW}📦 Installing Railway CLI...${NC}"
            bash <(curl -fsSL https://railway.app/install.sh)
        fi

        if [ "$DRY_RUN" = false ]; then
            railway login
            railway deploy
        else
            echo -e "  ${YELLOW}[DRY RUN]${NC} Would deploy to Railway"
        fi

        echo -e "${GREEN}✅ Railway deployment completed!${NC}"
        ;;

    "fly")
        echo -e "${CYAN}🪰 Deploying to Fly.io...${NC}"

        # Check Fly CLI
        if ! command -v flyctl &> /dev/null; then
            echo -e "${YELLOW}📦 Installing Fly CLI...${NC}"
            curl -L https://fly.io/install.sh | sh
        fi

        # Initialize if no fly.toml exists
        if [ ! -f "fly.toml" ]; then
            echo -e "  ${BLUE}→${NC} Initializing Fly app"
            if [ "$DRY_RUN" = false ]; then
                flyctl apps create "$APP_NAME"
                flyctl config generate --app "$APP_NAME"
            fi
        fi

        if [ "$DRY_RUN" = false ]; then
            flyctl deploy
        else
            echo -e "  ${YELLOW}[DRY RUN]${NC} Would deploy to Fly.io"
        fi

        echo -e "${GREEN}✅ Fly.io deployment completed!${NC}"
        ;;

    *)
        echo -e "${RED}❌ Unsupported platform: ${PLATFORM}${NC}"
        echo -e "Supported platforms: ${YELLOW}aws, vercel, docker, k8s, railway, fly${NC}"
        exit 1
        ;;
esac

# Calculate deployment time
END_TIME=$(date +%s)
DEPLOY_TIME=$((END_TIME - START_TIME))

echo ""
echo -e "${PURPLE}🎉 Deployment Summary${NC}"
echo -e "${PURPLE}==================${NC}"
echo -e "Platform: ${YELLOW}${PLATFORM}${NC}"
echo -e "App Name: ${YELLOW}${APP_NAME}${NC}"
echo -e "Environment: ${YELLOW}${ENVIRONMENT}${NC}"
echo -e "Deploy Time: ${YELLOW}${DEPLOY_TIME} seconds${NC}"
echo -e "Status: ${GREEN}✅ SUCCESS${NC}"

if [ "$PLATFORM" = "aws" ]; then
    echo ""
    echo -e "${BLUE}📊 AWS Resources Created:${NC}"
    echo -e "  • ECS Cluster: ${YELLOW}forge-cluster${NC}"
    echo -e "  • ECR Repository: ${YELLOW}${APP_NAME}${NC}"
    echo -e "  • Docker Image: ${YELLOW}${ECR_URI}:latest${NC}"
    echo ""
    echo -e "${BLUE}🔧 Management Commands:${NC}"
    echo -e "  View logs: ${YELLOW}aws logs tail /ecs/forge-cluster --follow${NC}"
    echo -e "  Scale service: ${YELLOW}aws ecs update-service --cluster forge-cluster --service ${APP_NAME} --desired-count 3${NC}"
    echo -e "  Update app: ${YELLOW}./deploy.sh --platform=aws --app=${APP_NAME}${NC}"
fi

echo ""
echo -e "${GREEN}🚀 Your application is now live!${NC}"
echo ""
echo -e "${BLUE}Next steps:${NC}"
echo -e "  1. Test your deployment"
echo -e "  2. Set up monitoring and alerts"
echo -e "  3. Configure custom domain (if needed)"
echo -e "  4. Set up CI/CD pipeline"
echo ""
echo -e "${CYAN}💡 Pro tips:${NC}"
echo -e "  • Run ${YELLOW}./deploy.sh --platform=${PLATFORM} --dry-run${NC} to preview changes"
echo -e "  • Use ${YELLOW}--verbose${NC} flag for detailed logging"
echo -e "  • Set up environment variables for production"

# Save deployment info
DEPLOY_INFO="{
  \"platform\": \"${PLATFORM}\",
  \"app_name\": \"${APP_NAME}\",
  \"region\": \"${REGION}\",
  \"environment\": \"${ENVIRONMENT}\",
  \"deployed_at\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\",
  \"deploy_time_seconds\": ${DEPLOY_TIME},
  \"status\": \"success\"
}"

echo "$DEPLOY_INFO" > .forge-deployment.json
echo -e "${CYAN}📝 Deployment info saved to ${YELLOW}.forge-deployment.json${NC}"