
pipeline {
    agent any

    options {
        disableConcurrentBuilds()
        skipDefaultCheckout(true)
        timestamps()
    }

    environment {
        IMAGE_REPOSITORY = 'arunvineeth/securepipeline'
        FRONTEND_API_URL = 'http://api.securepipeline.local'

        BACKEND_TAG = "backend-${BUILD_NUMBER}"
        FRONTEND_TAG = "frontend-${BUILD_NUMBER}"

        MINIKUBE_PROFILE = 'minikube'
        MINIKUBE_HOME = 'C:\\Users\\HP Laptop\\.minikube'
        KUBECONFIG = 'C:\\Users\\HP Laptop\\.kube\\config'

        NPM_CONFIG_CACHE = 'C:\\ProgramData\\Jenkins\\.npm-cache'
        JENKINS_DEPENDENCY_CACHE = 'C:\\ProgramData\\Jenkins\\dependency-cache'

        RELEASE = 'secureops'
        HELM_CHART = 'helm/securepipeline'
    }

    stages {

        // 1. CHECKOUT
        stage('Checkout') {
            steps {
                echo '===== CHECKING OUT SOURCE CODE ====='

                retry(3) {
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
                            timeout: 20
                        ]]
                    ])
                }

                echo 'SUCCESS: Source code checked out'
            }
        }

        // 2. GITLEAKS
        stage('Gitleaks Secret Scan') {
            steps {
                bat '''
                    @echo off
                    echo ===== GITLEAKS SECRET SCAN =====

                    docker run --rm ^
                        --mount "type=bind,source=%WORKSPACE%,target=/path,readonly" ^
                        ghcr.io/gitleaks/gitleaks:latest ^
                        git /path --redact=100

                    if errorlevel 1 exit /b 1

                    echo SUCCESS: Gitleaks scan completed
                '''
            }
        }

        // 3. PREPARE DEPENDENCIES
        stage('Prepare Dependencies') {
            parallel {

                stage('Frontend Dependencies') {
                    steps {
                        dir('frontend') {
                            script {
                                bat '''
                                    @echo off
                                    if not exist "%NPM_CONFIG_CACHE%" mkdir "%NPM_CONFIG_CACHE%"
                                    if not exist "%JENKINS_DEPENDENCY_CACHE%" mkdir "%JENKINS_DEPENDENCY_CACHE%"
                                '''

                                def cacheStatus = powershell(
                                    returnStdout: true,
                                    script: '''
                                        $ErrorActionPreference = "Stop"

                                        if (!(Test-Path "package.json") -or
                                            !(Test-Path "package-lock.json")) {
                                            throw "Frontend package.json or package-lock.json is missing."
                                        }

                                        $lockHash = (Get-FileHash "package-lock.json" -Algorithm SHA256).Hash
                                        $packageHash = (Get-FileHash "package.json" -Algorithm SHA256).Hash
                                        $nodeVersion = (node --version).Trim()
                                        $npmVersion = (npm --version).Trim()

                                        $key = "frontend-$lockHash-$packageHash-$nodeVersion-$npmVersion"
                                        $cacheDir = Join-Path $env:JENKINS_DEPENDENCY_CACHE $key
                                        $cachedModules = Join-Path $cacheDir "node_modules"
                                        $complete = Join-Path $cacheDir ".complete"

                                        if ((Test-Path $cachedModules) -and (Test-Path $complete)) {
                                            robocopy $cachedModules "node_modules" /MIR /NFL /NDL /NJH /NJS /NC /NS /NP
                                            $copyCode = $LASTEXITCODE

                                            if ($copyCode -ge 8) {
                                                throw "Frontend dependency cache restore failed."
                                            }

                                            Write-Output "CACHE_HIT"
                                        }
                                        else {
                                            Write-Output "CACHE_MISS"
                                        }
                                    '''
                                ).trim()

                                if (cacheStatus == 'CACHE_HIT') {
                                    echo 'SUCCESS: Frontend dependencies restored from Jenkins cache'
                                } else if (cacheStatus == 'CACHE_MISS') {
                                    echo 'Frontend cache miss. Installing dependencies...'

                                    bat '''
                                        @echo off
                                        npm ci --legacy-peer-deps --prefer-offline --no-audit --no-fund --no-progress
                                        if errorlevel 1 exit /b 1
                                    '''

                                    powershell '''
                                        $ErrorActionPreference = "Stop"

                                        $lockHash = (Get-FileHash "package-lock.json" -Algorithm SHA256).Hash
                                        $packageHash = (Get-FileHash "package.json" -Algorithm SHA256).Hash
                                        $nodeVersion = (node --version).Trim()
                                        $npmVersion = (npm --version).Trim()

                                        $key = "frontend-$lockHash-$packageHash-$nodeVersion-$npmVersion"
                                        $cacheDir = Join-Path $env:JENKINS_DEPENDENCY_CACHE $key
                                        $cachedModules = Join-Path $cacheDir "node_modules"
                                        $complete = Join-Path $cacheDir ".complete"

                                        New-Item -ItemType Directory -Force -Path $cacheDir | Out-Null

                                        robocopy "node_modules" $cachedModules /MIR /NFL /NDL /NJH /NJS /NC /NS /NP
                                        $copyCode = $LASTEXITCODE

                                        if ($copyCode -ge 8) {
                                            throw "Frontend dependency cache creation failed."
                                        }

                                        Set-Content -Path $complete -Value "complete"
                                    '''

                                    echo 'SUCCESS: Frontend dependencies installed and cached'
                                } else {
                                    error "Unexpected frontend dependency cache result: ${cacheStatus}"
                                }
                            }
                        }
                    }
                }

                stage('Backend Dependencies') {
                    steps {
                        dir('backend') {
                            script {
                                bat '''
                                    @echo off
                                    if not exist "%NPM_CONFIG_CACHE%" mkdir "%NPM_CONFIG_CACHE%"
                                    if not exist "%JENKINS_DEPENDENCY_CACHE%" mkdir "%JENKINS_DEPENDENCY_CACHE%"
                                '''

                                def cacheStatus = powershell(
                                    returnStdout: true,
                                    script: '''
                                        $ErrorActionPreference = "Stop"

                                        if (!(Test-Path "package.json") -or
                                            !(Test-Path "package-lock.json")) {
                                            throw "Backend package.json or package-lock.json is missing."
                                        }

                                        $lockHash = (Get-FileHash "package-lock.json" -Algorithm SHA256).Hash
                                        $packageHash = (Get-FileHash "package.json" -Algorithm SHA256).Hash
                                        $nodeVersion = (node --version).Trim()
                                        $npmVersion = (npm --version).Trim()

                                        $key = "backend-$lockHash-$packageHash-$nodeVersion-$npmVersion"
                                        $cacheDir = Join-Path $env:JENKINS_DEPENDENCY_CACHE $key
                                        $cachedModules = Join-Path $cacheDir "node_modules"
                                        $complete = Join-Path $cacheDir ".complete"

                                        if ((Test-Path $cachedModules) -and (Test-Path $complete)) {
                                            robocopy $cachedModules "node_modules" /MIR /NFL /NDL /NJH /NJS /NC /NS /NP
                                            $copyCode = $LASTEXITCODE

                                            if ($copyCode -ge 8) {
                                                throw "Backend dependency cache restore failed."
                                            }

                                            Write-Output "CACHE_HIT"
                                        }
                                        else {
                                            Write-Output "CACHE_MISS"
                                        }
                                    '''
                                ).trim()

                                if (cacheStatus == 'CACHE_HIT') {
                                    echo 'SUCCESS: Backend dependencies restored from Jenkins cache'
                                } else if (cacheStatus == 'CACHE_MISS') {
                                    echo 'Backend cache miss. Installing dependencies...'

                                    bat '''
                                        @echo off
                                        npm ci --prefer-offline --no-audit --no-fund --no-progress
                                        if errorlevel 1 exit /b 1
                                    '''

                                    powershell '''
                                        $ErrorActionPreference = "Stop"

                                        $lockHash = (Get-FileHash "package-lock.json" -Algorithm SHA256).Hash
                                        $packageHash = (Get-FileHash "package.json" -Algorithm SHA256).Hash
                                        $nodeVersion = (node --version).Trim()
                                        $npmVersion = (npm --version).Trim()

                                        $key = "backend-$lockHash-$packageHash-$nodeVersion-$npmVersion"
                                        $cacheDir = Join-Path $env:JENKINS_DEPENDENCY_CACHE $key
                                        $cachedModules = Join-Path $cacheDir "node_modules"
                                        $complete = Join-Path $cacheDir ".complete"

                                        New-Item -ItemType Directory -Force -Path $cacheDir | Out-Null

                                        robocopy "node_modules" $cachedModules /MIR /NFL /NDL /NJH /NJS /NC /NS /NP
                                        $copyCode = $LASTEXITCODE

                                        if ($copyCode -ge 8) {
                                            throw "Backend dependency cache creation failed."
                                        }

                                        Set-Content -Path $complete -Value "complete"
                                    '''

                                    echo 'SUCCESS: Backend dependencies installed and cached'
                                } else {
                                    error "Unexpected backend dependency cache result: ${cacheStatus}"
                                }
                            }
                        }
                    }
                }
            }
        }

        // 4. UNIT TESTING
        stage('Unit Testing') {
            parallel {

                stage('Frontend Unit Tests') {
                    steps {
                        dir('frontend') {
                            script {
                                def testStatus = powershell(
                                    returnStdout: true,
                                    script: '''
                                        $tests = @()

                                        if (Test-Path "src") {
                                            $tests = @(
                                                Get-ChildItem -Path "src" -Recurse -File |
                                                Where-Object {
                                                    $_.Name -match '\\.(test|spec)\\.(js|jsx|ts|tsx)$'
                                                }
                                            )
                                        }

                                        if ($tests.Count -gt 0) {
                                            Write-Output "TESTS_FOUND"
                                        }
                                        else {
                                            Write-Output "NO_TESTS"
                                        }
                                    '''
                                ).trim()

                                if (testStatus == 'NO_TESTS') {
                                    echo 'WARNING: No frontend test files found in the Git checkout.'
                                    echo 'Frontend Jest tests skipped. No frontend unit-test pass is claimed.'
                                } else if (testStatus == 'TESTS_FOUND') {
                                    bat '''
                                        @echo off
                                        echo ===== FRONTEND UNIT TESTING =====

                                        set CI=true

                                        echo TEST START: %TIME%

                                        npm test -- --watchAll=false --runInBand

                                        if errorlevel 1 exit /b 1

                                        echo TEST END: %TIME%
                                        echo SUCCESS: Frontend unit tests passed
                                    '''
                                } else {
                                    error "Unexpected frontend test discovery result: ${testStatus}"
                                }
                            }
                        }
                    }
                }

                stage('Backend Unit Tests') {
                    steps {
                        dir('backend') {
                            bat '''
                                @echo off
                                echo ===== BACKEND UNIT TESTING =====

                                echo TEST START: %TIME%

                                npm test

                                if errorlevel 1 exit /b 1

                                echo TEST END: %TIME%
                                echo SUCCESS: Backend unit tests passed
                            '''
                        }
                    }
                }
            }
        }

        // 5. SONARQUBE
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
                            -Dsonar.exclusions=**/node_modules/**,**/build/**,**/coverage/**,**/dist/**,**/*.test.js,**/*.test.jsx,**/*.spec.js,**/*.spec.jsx ^
                            -Dsonar.sourceEncoding=UTF-8
                        """
                    }
                }
            }
        }

        // 6. CHECK ENVIRONMENT
        stage('Check Environment') {
            steps {
                bat '''
                    @echo off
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

        // 7. BUILD BACKEND IMAGE
        stage('Build Backend Image') {
            steps {
                bat '''
                    @echo off
                    echo ===== BUILDING BACKEND IMAGE =====

                    docker build ^
                        -t %IMAGE_REPOSITORY%:%BACKEND_TAG% ^
                        ./backend

                    if errorlevel 1 exit /b 1

                    echo SUCCESS: Backend image built
                '''
            }
        }

        // 8. BUILD FRONTEND IMAGE
        stage('Build Frontend Image') {
            steps {
                bat '''
                    @echo off
                    echo ===== BUILDING FRONTEND IMAGE =====

                    docker build ^
                        -t %IMAGE_REPOSITORY%:%FRONTEND_TAG% ^
                        ./frontend

                    if errorlevel 1 exit /b 1

                    echo SUCCESS: Frontend image built
                '''
            }
        }

        // 9. LOAD IMAGES INTO MINIKUBE
        stage('Load Images into Minikube') {
            steps {
                bat '''
                    @echo off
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

        // 10. CREATE OR UPDATE BACKEND SECRET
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

                        $secretYaml = kubectl create secret generic backend-secret `
                            --namespace=backend `
                            --from-literal=EMAIL="$env:EMAIL_USER" `
                            --from-literal=PASSWORD="$env:EMAIL_PASS" `
                            --from-literal=SECRET_KEY="$env:JWT_SECRET" `
                            --dry-run=client -o yaml

                        if ($LASTEXITCODE -ne 0) {
                            throw "Failed to generate Kubernetes secret YAML."
                        }

                        $secretYaml | kubectl apply -f -

                        if ($LASTEXITCODE -ne 0) {
                            throw "Failed to apply Kubernetes backend secret."
                        }

                        Write-Output "SUCCESS: Backend secret created or updated"
                    '''
                }
            }
        }

        // 11. HELM DEPLOYMENT
        stage('Helm Deployment') {
            steps {
                bat '''
                    @echo off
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

        // 12. VERIFY DEPLOYMENT
        stage('Verify Deployment') {
            steps {
                bat '''
                    @echo off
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
