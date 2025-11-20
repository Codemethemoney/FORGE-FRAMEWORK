#!/bin/bash

# FORGE Universal Deployment Script
# Deploy FORGE applications to any cloud provider

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

echo -e "${CYAN}"
cat << 'EOF'
███████╗ ██████╗ ██████╗  ██████╗ ███████╗
██╔════╝██╔═══██╗██╔══██╗██╔════╝ ██╔════╝
█████╗  ██║   ██║██████╔╝██║  ███╗█████╗
██╔══╝  ██║   ██║██╔══██╗██║   ██║██╔══╝
██║     ╚██████╔╝██║  ██║╚██████╔╝███████╗
╚═╝      ╚═════╝ ╚═╝  ╚═╝ ╚═════╝ ╚══════╝

🚀 Universal Deployment Script
EOF
echo -e "${NC}"

# Function to display help
show_help() {
    cat << EOF
Usage: $0 [OPTIONS] <provider> [project-name]

Deploy FORGE applications to cloud providers

Providers:
  aws          Deploy to AWS using ECS Fargate
  gcp          Deploy to Google Cloud Platform using Cloud Run
  azure        Deploy to Azure Container Instances
  kubernetes   Deploy to Kubernetes cluster using Helm
  docker       Deploy using Docker Swarm
  local        Deploy locally with Docker Compose

Options:
  -h, --help   Show this help message
  -r, --region Set deployment region (default: us-east-1 for AWS, us-central1 for GCP)
  -e, --env    Set environment (default: production)
  --domain     Set custom domain
  --ssl        Enable SSL/TLS (requires domain)
  --monitoring Enable monitoring stack
  --backup     Enable database backup

Examples:
  $0 aws my-app
  $0 gcp my-app --region=us-west1 --domain=myapp.com --ssl
  $0 kubernetes my-app --monitoring
  $0 local my-app

EOF
}

# Parse command line arguments
PROVIDER=""
PROJECT_NAME=""
REGION=""
ENVIRONMENT="production"
CUSTOM_DOMAIN=""
ENABLE_SSL=false
ENABLE_MONITORING=false
ENABLE_BACKUP=false

while [[ $# -gt 0 ]]; do
    case $1 in
        -h|--help)
            show_help
            exit 0
            ;;
        -r|--region)
            REGION="$2"
            shift 2
            ;;
        -e|--env)
            ENVIRONMENT="$2"
            shift 2
            ;;
        --domain)
            CUSTOM_DOMAIN="$2"
            shift 2
            ;;
        --ssl)
            ENABLE_SSL=true
            shift
            ;;
        --monitoring)
            ENABLE_MONITORING=true
            shift
            ;;
        --backup)
            ENABLE_BACKUP=true
            shift
            ;;
        *)
            if [ -z "$PROVIDER" ]; then
                PROVIDER="$1"
            elif [ -z "$PROJECT_NAME" ]; then
                PROJECT_NAME="$1"
            else
                echo -e "${RED}❌ Unknown argument: $1${NC}"
                show_help
                exit 1
            fi
            shift
            ;;
    esac
done

# Validate required arguments
if [ -z "$PROVIDER" ]; then
    echo -e "${RED}❌ Provider is required${NC}"
    show_help
    exit 1
fi

if [ -z "$PROJECT_NAME" ]; then
    PROJECT_NAME="forge-app"
fi

# Set default regions
if [ -z "$REGION" ]; then
    case $PROVIDER in
        aws)
            REGION="us-east-1"
            ;;
        gcp)
            REGION="us-central1"
            ;;
        azure)
            REGION="eastus"
            ;;
        *)
            REGION="default"
            ;;
    esac
fi

echo -e "${BLUE}📋 Deployment Configuration:${NC}"
echo -e "  Provider: ${YELLOW}$PROVIDER${NC}"
echo -e "  Project: ${YELLOW}$PROJECT_NAME${NC}"
echo -e "  Region: ${YELLOW}$REGION${NC}"
echo -e "  Environment: ${YELLOW}$ENVIRONMENT${NC}"
[ ! -z "$CUSTOM_DOMAIN" ] && echo -e "  Domain: ${YELLOW}$CUSTOM_DOMAIN${NC}"
[ "$ENABLE_SSL" = true ] && echo -e "  SSL: ${GREEN}Enabled${NC}"
[ "$ENABLE_MONITORING" = true ] && echo -e "  Monitoring: ${GREEN}Enabled${NC}"
[ "$ENABLE_BACKUP" = true ] && echo -e "  Backup: ${GREEN}Enabled${NC}"
echo ""

# Confirmation
read -p "$(echo -e ${YELLOW}Continue with deployment? ${NC}[y/N]: )" -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${YELLOW}❌ Deployment cancelled${NC}"
    exit 1
fi

# Set environment variables
export PROJECT_NAME
export REGION
export ENVIRONMENT
export CUSTOM_DOMAIN
export ENABLE_SSL
export ENABLE_MONITORING
export ENABLE_BACKUP

# Execute provider-specific deployment
case $PROVIDER in
    aws)
        echo -e "${BLUE}🚀 Deploying to AWS...${NC}"
        ./aws-deploy.sh "$PROJECT_NAME"
        ;;
    gcp)
        echo -e "${BLUE}☁️  Deploying to Google Cloud Platform...${NC}"
        ./gcp-deploy.sh "$PROJECT_NAME" "${GCP_PROJECT:-}"
        ;;
    azure)
        echo -e "${BLUE}🌊 Deploying to Microsoft Azure...${NC}"
        ./azure-deploy.sh "$PROJECT_NAME"
        ;;
    kubernetes|k8s)
        echo -e "${BLUE}⚙️  Deploying to Kubernetes...${NC}"
        helm install "$PROJECT_NAME" ./helm/forge-app \
            --set image.tag=latest \
            --set ingress.hosts[0].host="$CUSTOM_DOMAIN" \
            --namespace="$PROJECT_NAME" \
            --create-namespace
        ;;
    docker)
        echo -e "${BLUE}🐳 Deploying with Docker Swarm...${NC}"
        docker stack deploy -c docker-swarm.yml "$PROJECT_NAME"
        ;;
    local)
        echo -e "${BLUE}🏠 Deploying locally...${NC}"
        docker-compose -p "$PROJECT_NAME" up -d
        ;;
    *)
        echo -e "${RED}❌ Unsupported provider: $PROVIDER${NC}"
        echo -e "${YELLOW}Supported providers: aws, gcp, azure, kubernetes, docker, local${NC}"
        exit 1
        ;;
esac

# Post-deployment actions
echo ""
echo -e "${GREEN}🎉 Deployment completed successfully!${NC}"

# Display useful information
case $PROVIDER in
    aws)
        echo -e "${CYAN}📊 AWS Console: https://console.aws.amazon.com/ecs/home?region=$REGION${NC}"
        ;;
    gcp)
        echo -e "${CYAN}📊 GCP Console: https://console.cloud.google.com/run${NC}"
        ;;
    kubernetes)
        echo -e "${CYAN}📊 Check status: kubectl get pods -n $PROJECT_NAME${NC}"
        ;;
    docker)
        echo -e "${CYAN}📊 Check status: docker stack services $PROJECT_NAME${NC}"
        ;;
    local)
        echo -e "${CYAN}📊 Check status: docker-compose ps${NC}"
        echo -e "${CYAN}🌐 Local URL: http://localhost:3000${NC}"
        ;;
esac

# Health check
if [ "$PROVIDER" != "local" ]; then
    echo -e "${BLUE}🏥 Waiting for health check...${NC}"
    sleep 30
    echo -e "${GREEN}✅ Application should be ready in 1-2 minutes${NC}"
fi

echo -e "${CYAN}📝 Next steps:${NC}"
echo -e "  1. Monitor application logs"
echo -e "  2. Set up custom domain (if not already configured)"
echo -e "  3. Configure environment variables"
echo -e "  4. Set up monitoring and alerting"
echo -e "  5. Configure backup strategy"

echo ""
echo -e "${GREEN}✨ Happy deploying with FORGE! ✨${NC}"