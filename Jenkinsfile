
pipeline {
    agent any

    environment {
        // Docker image repository
        IMAGE_REPOSITORY = 'arunvineeth/securepipeline'

        // Frontend API URL
        FRONTEND_API_URL = 'http://api.securepipeline.local'

        // Dynamic image tags
        BACKEND_TAG  = "backend-${BUILD_NUMBER}"
        FRONTEND_TAG = "frontend-${BUILD_NUMBER}"

        // Minikube configuration
        MINIKUBE_PROFILE = 'minikube'
        MINIKUBE_HOME = 'C:\\Users\\HP Laptop\\.minikube'
        KUBECONFIG = 'C:\\Users\\HP Laptop\\.kube\\config'

        // Persistent npm download cache
        NPM_CONFIG_CACHE = 'C:\\ProgramData\\Jenkins\\.npm-cache'

        // Helm configuration
        RELEASE = 'secureops'
        HELM_CHART = 'helm/securepipeline'
    }

    stages {

        // 1. CHECKOUT SOURCE CODE
        stage('Checkout') {
            steps {
                echo '===== CHECKING OUT SOURCE CODE ====='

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

        // 2. GITLEAKS SECRET SCAN
        stage('Gitleaks Secret Scan') {
            steps {
                bat '''
                    echo ===== GITLEAKS SECRET SCAN =====

                    docker run --rm ^
                        --mount "type=bind,source=%WORKSPACE%,target=/path,readonly" ^
                        ghcr.io/gitleaks/gitleaks:latest ^
                        git /path --redact=100

                    if errorlevel 1 exit /b 1

                    echo SUCCESS: No secrets detected
                '''
            }
        }

        // 3. PARALLEL UNIT TESTING
        stage('Unit Testing') {
            parallel {

                // FRONTEND UNIT TESTS
                stage('Frontend Unit Tests') {
                    steps {
                        dir('frontend') {

                            echo '===== FRONTEND DEPENDENCY CHECK ====='

                            powershell '''
                                $ErrorActionPreference = "Stop"

                                if (!(Test-Path "package-lock.json")) {
                                    throw "Frontend package-lock.json not found"
                                }

                                $lockHash = (Get-FileHash "package-lock.json").Hash
                                $nodeVersion = (node --version).Trim()
                                $npmVersion = (npm --version).Trim()

                                $fingerprint = "$lockHash|$nodeVersion|$npmVersion"

                                $marker = ".jenkins-lock-hash"

                                $reuse = (
                                    (Test-Path "node_modules") -and
                                    (Test-Path $marker) -and
                                    ((Get-Content $marker -Raw).Trim() -eq $fingerprint)
                                )

                                if ($reuse) {
                                    Write-Output "SUCCESS: Reusing frontend dependencies"
                                }
                                else {
                                    Write-Output "Installing frontend dependencies..."

                                    npm ci --prefer-offline --no-audit --no-fund

                                    if ($LASTEXITCODE -ne 0) {
                                        exit $LASTEXITCODE
                                    }

                                    Set-Content -Path $marker -Value $fingerprint

                                    Write-Output "SUCCESS: Frontend dependencies installed"
                                }
                            '''

                            bat '''
                                echo ===== RUNNING FRONTEND UNIT TESTS =====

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

                            echo '===== BACKEND DEPENDENCY CHECK ====='

                            powershell '''
                                $ErrorActionPreference = "Stop"

                                if (!(Test-Path "package-lock.json")) {
                                    throw "Backend package-lock.json not found"
                                }

                                $lockHash = (Get-FileHash "package-lock.json").Hash
                                $nodeVersion = (node --version).Trim()
                                $npmVersion = (npm --version).Trim()

                                $fingerprint = "$lockHash|$nodeVersion|$npmVersion"

                                $marker = ".jenkins-lock-hash"

                                $reuse = (
                                    (Test-Path "node_modules") -and
                                    (Test-Path $marker) -and
                                    ((Get-Content $marker -Raw).Trim() -eq $fingerprint)
                                )

                                if ($reuse) {
                                    Write-Output "SUCCESS: Reusing backend dependencies"
                                }
                                else {
                                    Write-Output "Installing backend dependencies..."

                                    npm ci --prefer-offline --no-audit --no-fund

                                    if ($LASTEXITCODE -ne 0) {
                                        exit $LASTEXITCODE
                                    }

                                    Set-Content -Path $marker -Value $fingerprint

                                    Write-Output "SUCCESS: Backend dependencies installed"
                                }
                            '''

                            bat '''
                                echo ===== RUNNING BACKEND UNIT TESTS =====

                                npm test

                                if errorlevel 1 exit /b 1

                                echo SUCCESS: Backend tests passed
                            '''
                        }
                    }
                }
            }
        }

        // 4. SONARQUBE CODE ANALYSIS
        stage('SonarQube Code Analysis') {
            steps {
                script {
                    def scannerHome = tool 'SonarScanner'

                    withSonarQubeEnv('SonarQube') {
                        bat """
                            "${scannerHome}\\bin\\sonar-scanner.bat" ^
                            -Dsonar.projectKey=secureops-pipeline ^
                            -Dsonar.projectName=SecureOps-Pipeline ^
                            -Dsonar.sources=frontend/src,backend ^
                            -Dsonar.exclusions=**/node_modules/**,**/build/**,**/coverage/**,**/dist/**,**/*.test.js,**/*.test.jsx ^
                            -Dsonar.sourceEncoding=UTF-8
                        """
                    }
                }
            }
        }

        // 5. CHECK BUILD ENVIRONMENT
        stage('Check Environment') {
            steps {
                bat '''
                    echo ===== CHECKING DOCKER =====

                    docker info
                    if errorlevel 1 exit /b 1

                    echo ===== CHECKING MINIKUBE =====

                    minikube -p %MINIKUBE_PROFILE% status
                    if errorlevel 1 exit /b 1

                    echo ===== CHECKING KUBERNETES =====

                    kubectl get nodes
                    if errorlevel 1 exit /b 1

                    echo ===== CHECKING HELM =====

                    helm version
                    if errorlevel 1 exit /b 1

                    echo SUCCESS: Required tools are available
                '''
            }
        }

        // 6. BUILD BACKEND IMAGE
        stage('Build Backend Image') {
            steps {
                bat '''
                    echo ===== BUILDING BACKEND IMAGE =====

                    docker build ^
                        -t %IMAGE_REPOSITORY%:%BACKEND_TAG% ^
                        ./backend

                    if errorlevel 1 exit /b 1

                    echo SUCCESS: Backend image built
                '''
            }
        }

        // 7. BUILD FRONTEND IMAGE
        stage('Build Frontend Image') {
            steps {
                bat '''
                    echo ===== BUILDING FRONTEND IMAGE =====

                    docker build ^
                        -t %IMAGE_REPOSITORY%:%FRONTEND_TAG% ^
                        ./frontend

                    if errorlevel 1 exit /b 1

                    echo SUCCESS: Frontend image built
                '''
            }
        }

        // 8. LOAD IMAGES INTO MINIKUBE
        stage('Load Images into Minikube') {
            steps {
                bat '''
                    echo ===== LOADING BACKEND IMAGE =====

                    minikube -p %MINIKUBE_PROFILE% image load %IMAGE_REPOSITORY%:%BACKEND_TAG%
                    if errorlevel 1 exit /b 1

                    echo ===== LOADING FRONTEND IMAGE =====

                    minikube -p %MINIKUBE_PROFILE% image load %IMAGE_REPOSITORY%:%FRONTEND_TAG%
                    if errorlevel 1 exit /b 1

                    echo SUCCESS: Images loaded into Minikube
                '''
            }
        }

        // 9. CREATE BACKEND KUBERNETES SECRET
        stage('Create Backend Secret') {
            steps {
                withCredentials([
                    string(credentialsId: 'email-user', variable: 'EMAIL_USER'),
                    string(credentialsId: 'email-pass', variable: 'EMAIL_PASS'),
                    string(credentialsId: 'jwt-secret', variable: 'JWT_SECRET')
                ]) {
                    powershell '''
                        $ErrorActionPreference = "Stop"

                        Write-Output "===== CREATING BACKEND SECRET ====="

                        kubectl create secret generic backend-secret `
                            --namespace=backend `
                            --from-literal=EMAIL="$env:EMAIL_USER" `
                            --from-literal=PASSWORD="$env:EMAIL_PASS" `
                            --from-literal=SECRET_KEY="$env:JWT_SECRET" `
                            --dry-run=client -o yaml |
                            kubectl apply -f -

                        if ($LASTEXITCODE -ne 0) {
                            exit 1
                        }

                        Write-Output "SUCCESS: Backend secret created or updated"
                    '''
                }
            }
        }

        // 10. HELM DEPLOYMENT
        stage('Helm Deployment') {
            steps {
                bat '''
                    echo ===== DEPLOYING APPLICATION WITH HELM =====

                    helm upgrade --install %RELEASE% %HELM_CHART% ^
                        --set-string backend.image.repository=%IMAGE_REPOSITORY% ^
                        --set-string backend.image.tag=%BACKEND_TAG% ^
                        --set-string frontend.image.repository=%IMAGE_REPOSITORY% ^
                        --set-string frontend.image.tag=%FRONTEND_TAG% ^
                        --set-string frontend.config.baseUrl=%FRONTEND_API_URL% ^
                        --wait ^
                        --timeout 5m

                    if errorlevel 1 exit /b 1

                    echo SUCCESS: Helm deployment completed
                '''
            }
        }

        // 11. VERIFY DEPLOYMENT
        stage('Verify Deployment') {
            steps {
                bat '''
                    echo ===== CHECKING FRONTEND DEPLOYMENT =====

                    kubectl rollout status deployment/frontend -n frontend --timeout=180s
                    if errorlevel 1 exit /b 1

                    echo ===== CHECKING BACKEND DEPLOYMENT =====

                    kubectl rollout status deployment/backend -n backend --timeout=180s
                    if errorlevel 1 exit /b 1

                    echo ===== CHECKING MONGODB DEPLOYMENT =====

                    kubectl rollout status deployment/mongodb -n database --timeout=180s
                    if errorlevel 1 exit /b 1

                    echo ===== CHECKING PODS =====

                    kubectl get pods -n frontend
                    kubectl get pods -n backend
                    kubectl get pods -n database

                    echo SUCCESS: All deployments verified
                '''
            }
        }
    }

    // POST BUILD ACTIONS
    post {
        success {
            echo 'SUCCESS: SecureOps CI/CD Pipeline completed successfully!'
        }

        failure {
            echo 'FAILURE: SecureOps CI/CD Pipeline failed. Check Console Output.'
        }

        always {
            echo '===== SECUREOPS PIPELINE EXECUTION FINISHED ====='
        }
    }
}
