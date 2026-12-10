pipeline {
    agent any

    environment {
        // Docker image repository
        IMAGE_REPOSITORY = 'arunvineeth/securepipeline'

        // Frontend API URL (Kubernetes Ingress)
        FRONTEND_API_URL = 'http://api.securepipeline.local'

        // Dynamic image tags
        BACKEND_TAG  = "backend-${BUILD_NUMBER}"
        FRONTEND_TAG = "frontend-${BUILD_NUMBER}"

        // Minikube configuration
        MINIKUBE_PROFILE = 'minikube'
        MINIKUBE_HOME = 'C:\\Users\\HP Laptop\\.minikube'
        KUBECONFIG = 'C:\\Users\\HP Laptop\\.kube\\config'

        // Helm configuration
        RELEASE = 'secureops'
        HELM_CHART = 'helm/securepipeline'
    }

    stages {

        // 1. CHECKOUT MAIN BRANCH ONLY
        stage('Checkout') {
            steps {
                echo '===== CLEAN JENKINS WORKSPACE ====='
                deleteDir()

                echo '===== CHECKOUT MAIN BRANCH ONLY ====='

                checkout([
                    $class: 'GitSCM',
                    branches: [[name: '*/main']],
                    userRemoteConfigs: [[
                        url: 'https://github.com/ArunVineethj/SecureOps-Pipeline.git',
                        refspec: '+refs/heads/main:refs/remotes/origin/main'
                    ]],
                    extensions: [[
                        $class: 'CloneOption',
                        noTags: true,
                        shallow: false,
                        honorRefspec: true,
                        timeout: 10
                    ]]
                ])
            }
        }

        // 2. GITLEAKS SECRET SCANNING
        stage('Gitleaks Secret Scan') {
            steps {
                bat '''
                    echo ===== GITLEAKS SECRET SCAN =====

                    docker run --rm ^
                        --mount "type=bind,source=%WORKSPACE%,target=/path,readonly" ^
                        ghcr.io/gitleaks/gitleaks:latest ^
                        git /path --redact=100

                    if errorlevel 1 exit /b 1

                    echo SUCCESS: No secrets detected by Gitleaks
                '''
            }
        }

        // 3. UNIT TESTING
        stage('Unit Testing') {
            parallel {

                // FRONTEND UNIT TESTS
                stage('Frontend Unit Tests') {
                    steps {
                        dir('frontend') {
                            bat '''
                                echo ===== FRONTEND UNIT TESTING =====

                                npm ci
                                if errorlevel 1 exit /b 1

                                set CI=true
                                npm test -- --watchAll=false
                                if errorlevel 1 exit /b 1

                                echo SUCCESS: Frontend tests passed
                            '''
                        }
                    }
                }

                // BACKEND UNIT TESTS
                stage('Backend Unit Tests') {
                    steps {
                        dir('backend') {
                            bat '''
                                echo ===== BACKEND UNIT TESTING =====

                                npm ci
                                if errorlevel 1 exit /b 1

                                npm test
                                if errorlevel 1 exit /b 1

                                echo SUCCESS: Backend tests passed
                            '''
                        }
                    }
                }
            }
        }

        // 4. CHECK MINIKUBE ACCESS
        stage('Check Minikube Access') {
            steps {
                powershell '''
                    $ErrorActionPreference = "Stop"

                    Write-Host "===== CHECK SSH KEY ====="

                    $key = Join-Path $env:MINIKUBE_HOME 'machines\\minikube\\id_rsa'

                    if (-not (Test-Path -LiteralPath $key -PathType Leaf)) {
                        throw "Minikube SSH key not found: $key"
                    }

                    $stream = $null

                    try {
                        $stream = [System.IO.File]::Open(
                            $key,
                            [System.IO.FileMode]::Open,
                            [System.IO.FileAccess]::Read,
                            [System.IO.FileShare]::Read
                        )

                        Write-Host "SUCCESS: Jenkins can read Minikube SSH key"
                    }
                    finally {
                        if ($null -ne $stream) {
                            $stream.Dispose()
                        }
                    }

                    Write-Host "===== CHECK KUBECONFIG ====="

                    if (-not (Test-Path -LiteralPath $env:KUBECONFIG)) {
                        throw "Kubeconfig not found: $env:KUBECONFIG"
                    }

                    Write-Host "SUCCESS: Kubeconfig exists"

                    Write-Host "===== JENKINS ACCOUNT ====="
                    whoami
                '''
            }
        }

        // 5. CHECK DOCKER AND MINIKUBE
        stage('Check Environment') {
            steps {
                bat '''
                    echo ===== CHECK DOCKER =====

                    docker info
                    if errorlevel 1 exit /b 1

                    echo ===== CHECK MINIKUBE =====

                    minikube -p %MINIKUBE_PROFILE% status
                    if errorlevel 1 exit /b 1

                    echo ===== CHECK KUBERNETES =====

                    kubectl get nodes
                    if errorlevel 1 exit /b 1
                '''
            }
        }

        // 6. BUILD BACKEND IMAGE
        stage('Build Backend Image') {
            steps {
                bat '''
                    echo ===== BUILD BACKEND =====

                    docker build ^
                        -t %IMAGE_REPOSITORY%:%BACKEND_TAG% ^
                        backend

                    if errorlevel 1 exit /b 1

                    docker image inspect %IMAGE_REPOSITORY%:%BACKEND_TAG%
                    if errorlevel 1 exit /b 1
                '''
            }
        }

        // 7. BUILD FRONTEND IMAGE
        stage('Build Frontend Image') {
            steps {
                bat '''
                    echo ===== BUILD FRONTEND =====

                    echo Backend API URL: %FRONTEND_API_URL%

                    docker build ^
                        --build-arg REACT_APP_BASE_URL=%FRONTEND_API_URL% ^
                        -t %IMAGE_REPOSITORY%:%FRONTEND_TAG% ^
                        frontend

                    if errorlevel 1 exit /b 1

                    docker image inspect %IMAGE_REPOSITORY%:%FRONTEND_TAG%
                    if errorlevel 1 exit /b 1
                '''
            }
        }

        // 8. LOAD IMAGES INTO MINIKUBE
        stage('Load Images into Minikube') {
            steps {
                bat '''
                    echo ===== LOAD BACKEND IMAGE =====

                    minikube -p %MINIKUBE_PROFILE% image load %IMAGE_REPOSITORY%:%BACKEND_TAG%
                    if errorlevel 1 exit /b 1

                    echo ===== LOAD FRONTEND IMAGE =====

                    minikube -p %MINIKUBE_PROFILE% image load %IMAGE_REPOSITORY%:%FRONTEND_TAG%
                    if errorlevel 1 exit /b 1

                    echo ===== VERIFY MINIKUBE IMAGES =====

                    minikube -p %MINIKUBE_PROFILE% image ls
                    if errorlevel 1 exit /b 1
                '''
            }
        }

        // 9. CREATE OR UPDATE BACKEND SECRET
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

                        Write-Host "===== UPDATE BACKEND SECRET ====="

                        if ([string]::IsNullOrWhiteSpace($env:EMAIL) -or
                            [string]::IsNullOrWhiteSpace($env:EMAIL_PASSWORD) -or
                            [string]::IsNullOrWhiteSpace($env:JWT_SECRET)) {
                            throw "One or more Jenkins credentials are empty"
                        }

                        $secretYaml = kubectl create secret generic backend-secret `
                            --namespace=backend `
                            --from-literal="EMAIL=$env:EMAIL" `
                            --from-literal="PASSWORD=$env:EMAIL_PASSWORD" `
                            --from-literal="SECRET_KEY=$env:JWT_SECRET" `
                            --dry-run=client -o yaml

                        if ($LASTEXITCODE -ne 0) {
                            throw "Failed to generate backend Secret"
                        }

                        $secretYaml | kubectl apply -f -

                        if ($LASTEXITCODE -ne 0) {
                            throw "Failed to apply backend Secret"
                        }

                        Write-Host "SUCCESS: Backend Secret updated"
                    '''
                }
            }
        }

        // 10. DEPLOY APPLICATION USING HELM
        stage('Deploy with Helm') {
            steps {
                bat '''
                    echo ===== HELM DEPLOYMENT =====

                    helm upgrade --install %RELEASE% %HELM_CHART% ^
                        --namespace default ^
                        --set frontend.image.repository=%IMAGE_REPOSITORY% ^
                        --set-string frontend.image.tag=%FRONTEND_TAG% ^
                        --set frontend.image.pullPolicy=IfNotPresent ^
                        --set backend.image.repository=%IMAGE_REPOSITORY% ^
                        --set-string backend.image.tag=%BACKEND_TAG% ^
                        --set backend.image.pullPolicy=IfNotPresent ^
                        --wait --timeout 5m

                    if errorlevel 1 exit /b 1
                '''
            }
        }

        // 11. VERIFY DEPLOYMENT
        stage('Verify Deployment') {
            steps {
                bat '''
                    echo ===== VERIFY FRONTEND =====

                    kubectl rollout status deployment/frontend -n frontend --timeout=180s
                    if errorlevel 1 exit /b 1

                    echo ===== VERIFY BACKEND =====

                    kubectl rollout status deployment/backend -n backend --timeout=180s
                    if errorlevel 1 exit /b 1

                    echo ===== VERIFY MONGODB =====

                    kubectl rollout status deployment/mongodb -n database --timeout=180s
                    if errorlevel 1 exit /b 1

                    echo ===== ALL DEPLOYMENTS =====

                    kubectl get deployments -A

                    echo ===== ALL PODS =====

                    kubectl get pods -A

                    echo ===== ALL SERVICES =====

                    kubectl get services -A

                    echo ===== ALL INGRESS =====

                    kubectl get ingress -A

                    echo ===== PIPELINE DEPLOYMENT COMPLETED =====
                '''
            }
        }
    }

    post {
        success {
            echo 'SUCCESS: SecureOps CI/CD Pipeline completed!'
        }

        failure {
            echo 'FAILURE: SecureOps Pipeline failed. Check Console Output.'
        }

        always {
            echo 'SecureOps Pipeline execution finished.'
        }
    }
}
