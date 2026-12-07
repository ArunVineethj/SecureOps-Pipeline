
pipeline {
    agent any

    environment {
        IMAGE_REPOSITORY = 'arunvineeth/securepipeline'

        BACKEND_TAG  = "backend-${BUILD_NUMBER}"
        FRONTEND_TAG = "frontend-${BUILD_NUMBER}"

        RELEASE = 'secureops'
        HELM_CHART = 'helm/securepipeline'
    }

    stages {

        // =========================
        // 1. CHECKOUT
        // =========================
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        // =========================
        // 2. BUILD BACKEND
        // =========================
        stage('Build Backend Image') {
            steps {
                bat '''
                docker build -t %IMAGE_REPOSITORY%:%BACKEND_TAG% backend
                '''
            }
        }

        // =========================
        // 3. BUILD FRONTEND
        // =========================
        stage('Build Frontend Image') {
            steps {
                bat '''
                docker build -t %IMAGE_REPOSITORY%:%FRONTEND_TAG% frontend
                '''
            }
        }


        stage('Diagnose Jenkins Environment') {
              steps {
                  bat '''
                  echo ===== WINDOWS ACCOUNT =====
                  whoami

                  echo ===== USER PROFILE =====
                  echo %USERPROFILE%

                  echo ===== MINIKUBE LOCATION =====
                  where minikube

                  echo ===== MINIKUBE VERSION =====
                  minikube version

                  echo ===== MINIKUBE PROFILES =====
                  minikube profile list

                  echo ===== DOCKER ACCESS =====
                  docker ps
                  '''
    }
}


        // =========================
        // 4. LOAD IMAGES INTO MINIKUBE
        // =========================
        stage('Load Images into Minikube') {
            steps {
                bat '''
                minikube image load %IMAGE_REPOSITORY%:%BACKEND_TAG%
                minikube image load %IMAGE_REPOSITORY%:%FRONTEND_TAG%
                '''
            }
        }

        // =========================
        // 5. DEPLOY USING HELM
        // =========================
        stage('Deploy with Helm') {
            steps {
                bat '''
                helm upgrade --install %RELEASE% %HELM_CHART% --set frontend.image.repository=%IMAGE_REPOSITORY% --set frontend.image.tag=%FRONTEND_TAG% --set frontend.image.pullPolicy=IfNotPresent --set backend.image.repository=%IMAGE_REPOSITORY% --set backend.image.tag=%BACKEND_TAG% --set backend.image.pullPolicy=IfNotPresent
                '''
            }
        }

        // =========================
        // 6. CREATE KUBERNETES SECRET
        // =========================
        stage('Create Backend Secret') {
            steps {
                withCredentials([

                    string(
                        credentialsId: 'email-user',
                        variable: 'EMAIL'
                    ),

                    string(
                        credentialsId: 'email-pass',
                        variable: 'EMAIL_PASSWORD'
                    ),

                    string(
                        credentialsId: 'jwt-secret',
                        variable: 'JWT_SECRET'
                    )

                ]) {

                    powershell '''
                    $ErrorActionPreference = "Stop"

                    kubectl create secret generic backend-secret `
                      --namespace=backend `
                      --from-literal="EMAIL=$env:EMAIL" `
                      --from-literal="PASSWORD=$env:EMAIL_PASSWORD" `
                      --from-literal="SECRET_KEY=$env:JWT_SECRET" `
                      --dry-run=client -o yaml |
                      kubectl apply -f -

                    if ($LASTEXITCODE -ne 0) {
                        throw "Failed to create backend secret"
                    }
                    '''
                }
            }
        }

        // =========================
        // 7. RESTART BACKEND
        // =========================
        stage('Restart Backend') {
            steps {
                bat '''
                kubectl rollout restart deployment/backend -n backend
                kubectl rollout status deployment/backend -n backend --timeout=120s
                '''
            }
        }

        // =========================
        // 8. VERIFY DEPLOYMENT
        // =========================
        stage('Verify') {
            steps {
                bat '''
                kubectl get deployments -n frontend
                kubectl get deployments -n backend
                kubectl get deployments -n database

                kubectl get pods -n frontend
                kubectl get pods -n backend
                kubectl get pods -n database

                kubectl get services -A
                '''
            }
        }
    }

    post {
        success {
            echo 'SecureOps Pipeline completed successfully!'
        }

        failure {
            echo 'Pipeline failed. Check Jenkins Console Output.'
        }
    }
}
