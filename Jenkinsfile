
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

        DEPENDENCY_CACHE = 'D:\\secureops-pipeline\\Ecommerce-Mern\\.jenkins-dependencies'
        JEST_CACHE_DIR = 'C:\\ProgramData\\Jenkins\\jest-cache'

        RELEASE = 'secureops'
        HELM_CHART = 'helm/securepipeline'
    }

    stages {

        // ==========================================
        // 1. CHECKOUT SOURCE CODE
        // ==========================================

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

        // ==========================================
        // 2. GITLEAKS SECRET SCANNING
        // ==========================================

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

        // ==========================================
        // 3. CONNECT CACHED DEPENDENCIES
        // ==========================================

        stage('Connect Cached Dependencies') {
            steps {
                powershell '''
                    $ErrorActionPreference = "Stop"

                    Write-Output "===== CONNECTING DEPENDENCY CACHE ====="

                    $cacheRoot = $env:DEPENDENCY_CACHE

                    $items = @(
                        @{
                            Name = "Frontend"
                            Cache = Join-Path $cacheRoot "frontend\\node_modules"
                            Link = Join-Path $env:WORKSPACE "frontend\\node_modules"
                            Marker = "react-scripts\\package.json"
                        },
                        @{
                            Name = "Backend"
                            Cache = Join-Path $cacheRoot "backend\\node_modules"
                            Link = Join-Path $env:WORKSPACE "backend\\node_modules"
                            Marker = "jest\\package.json"
                        }
                    )

                    foreach ($item in $items) {

                        Write-Output "===== CHECKING $($item.Name) CACHE ====="

                        if (!(Test-Path -LiteralPath $item.Cache -PathType Container)) {
                            throw "$($item.Name) dependency cache not found: $($item.Cache)"
                        }

                        $markerPath = Join-Path $item.Cache $item.Marker

                        if (!(Test-Path -LiteralPath $markerPath)) {
                            throw "$($item.Name) required dependency is missing: $markerPath"
                        }

                        $existing = Get-Item -LiteralPath $item.Link -Force -ErrorAction SilentlyContinue

                        if ($null -ne $existing) {

                            if (($existing.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {

                                & cmd.exe /c "rmdir `"$($item.Link)`""

                                if ($LASTEXITCODE -ne 0) {
                                    throw "Could not remove existing junction: $($item.Link)"
                                }
                            }
                            else {
                                Remove-Item -LiteralPath $item.Link -Recurse -Force
                            }
                        }

                        New-Item -ItemType Junction -Path $item.Link -Target $item.Cache | Out-Null

                        if (!(Test-Path -LiteralPath (Join-Path $item.Link $item.Marker))) {
                            throw "Failed to connect $($item.Name) dependency cache."
                        }

                        Write-Output "SUCCESS: $($item.Name) dependencies connected."
                    }

                    Write-Output "SUCCESS: Both dependency caches are ready."
                '''
            }
        }

        // ==========================================
        // 4. FRONTEND AND BACKEND UNIT TESTING
        // ==========================================

        stage('Unit Testing') {
            parallel {

                stage('Frontend Unit Tests') {
                    steps {
                        dir('frontend') {
                            bat '''
                                @echo off

                                echo ===== FRONTEND TEST DISCOVERY =====

                                if not exist "%JEST_CACHE_DIR%\\frontend" mkdir "%JEST_CACHE_DIR%\\frontend"

                                powershell -NoProfile -ExecutionPolicy Bypass -Command "$tests = @(Get-ChildItem -Path '.\\src' -Recurse -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '\\.(test|spec)\\.(js|jsx|ts|tsx)$' }); if ($tests.Count -eq 0) { Write-Error 'No frontend test files found'; exit 1 }; $tests | ForEach-Object { Write-Host $_.FullName }"

                                if errorlevel 1 exit /b 1

                                echo ===== CHECK JEST CONFIGURATION =====

                                node -e "const p=require('./package.json'); console.log(JSON.stringify({testScript:p.scripts.test,jest:p.jest || 'No custom Jest configuration'},null,2))"

                                echo ===== CHECK REACT SCRIPTS =====

                                npm ls react-scripts

                                if errorlevel 1 exit /b 1

                                echo ===== FRONTEND UNIT TESTING =====

                                set CI=true

                                echo TEST START: %TIME%

                                npm test -- --watchAll=false --runInBand --cache --cacheDirectory="%JEST_CACHE_DIR%\\frontend" --no-watchman

                                if errorlevel 1 exit /b 1

                                echo TEST END: %TIME%
                                echo SUCCESS: Frontend unit tests passed
                            '''
                        }
                    }
                }

                stage('Backend Unit Tests') {
                    steps {
                        dir('backend') {
                            bat '''
                                @echo off

                                echo ===== CHECK JEST =====

                                npm ls jest

                                if errorlevel 1 exit /b 1

                                if not exist "%JEST_CACHE_DIR%\\backend" mkdir "%JEST_CACHE_DIR%\\backend"

                                echo ===== BACKEND UNIT TESTING =====

                                echo TEST START: %TIME%

                                npm test -- --runInBand --cache --cacheDirectory="%JEST_CACHE_DIR%\\backend" --no-watchman

                                if errorlevel 1 exit /b 1

                                echo TEST END: %TIME%
                                echo SUCCESS: Backend unit tests passed
                            '''
                        }
                    }
                }
            }
        }

        // ==========================================
        // 5. REMOVE DEPENDENCY JUNCTIONS
        // ==========================================

        stage('Remove Dependency Junctions') {
            steps {
                powershell '''
                    $ErrorActionPreference = "Stop"

                    Write-Output "===== REMOVING WORKSPACE DEPENDENCY JUNCTIONS ====="

                    $links = @(
                        (Join-Path $env:WORKSPACE "frontend\\node_modules"),
                        (Join-Path $env:WORKSPACE "backend\\node_modules")
                    )

                    foreach ($link in $links) {

                        $item = Get-Item -LiteralPath $link -Force -ErrorAction SilentlyContinue

                        if ($null -ne $item) {

                            if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {

                                & cmd.exe /c "rmdir `"$link`""

                                if ($LASTEXITCODE -ne 0) {
                                    throw "Failed to remove dependency junction: $link"
                                }

                                Write-Output "Removed junction: $link"
                            }
                            else {
                                throw "Expected a dependency junction but found a normal directory: $link"
                            }
                        }
                    }

                    Write-Output "SUCCESS: Workspace junctions removed."
                '''
            }
        }

        // ==========================================
        // 6. SONARQUBE CODE ANALYSIS
        // ==========================================

        stage('SonarQube Code Analysis') {
            steps {
                script {
                    def scannerHome = tool 'SonarScanner'

                    withSonarQubeEnv('SonarQube') {
                        bat """
                            @echo off

                            echo ===== SONARQUBE CODE ANALYSIS =====

                            set "PATH=C:\\Program Files\\nodejs;%PATH%"

                            echo ===== CHECKING NODE.JS =====
                            where node
                            node --version

                            echo ===== STARTING SONARQUBE SCANNER =====

                            "${scannerHome}\\bin\\sonar-scanner.bat" ^
                            -Dsonar.projectKey=secureops-pipeline-jenkins ^
                            -Dsonar.projectName=SecureOps-Pipeline-Jenkins ^
                            -Dsonar.sources=frontend/src,backend ^
                            -Dsonar.exclusions=**/node_modules/**,**/build/**,**/coverage/**,**/dist/**,**/*.test.js,**/*.test.jsx,**/*.spec.js,**/*.spec.jsx ^
                            -Dsonar.sourceEncoding=UTF-8 ^
                            -Dsonar.verbose=true ^
                            -Dsonar.log.level=DEBUG

                            if errorlevel 1 exit /b 1

                            echo SUCCESS: SonarQube analysis completed
                        """
                    }
                }
            }
        }

        // ==========================================
        // 7. CHECK REQUIRED ENVIRONMENT
        // ==========================================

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

        // ==========================================
        // 8. BUILD BACKEND DOCKER IMAGE
        // ==========================================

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

        // ==========================================
        // 9. BUILD FRONTEND DOCKER IMAGE
        // ==========================================

        stage('Build Frontend Image') {
            steps {
                bat '''
                    @echo off

                    echo ===== BUILDING FRONTEND IMAGE =====
                    echo FRONTEND API URL: %FRONTEND_API_URL%

                    docker build ^
                        --build-arg REACT_APP_BASE_URL=%FRONTEND_API_URL% ^
                        -t %IMAGE_REPOSITORY%:%FRONTEND_TAG% ^
                        ./frontend

                    if errorlevel 1 exit /b 1

                    echo SUCCESS: Frontend image built
                '''
            }
        }

        // ==========================================
        // 10. LOAD IMAGES INTO MINIKUBE
        // ==========================================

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

        // ==========================================
        // 11. CREATE OR UPDATE BACKEND SECRET
        // ==========================================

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
                            --from-literal="EMAIL=$env:EMAIL_USER" `
                            --from-literal="PASSWORD=$env:EMAIL_PASS" `
                            --from-literal="SECRET_KEY=$env:JWT_SECRET" `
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

        // ==========================================
        // 12. HELM DEPLOYMENT
        // ==========================================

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
                        --set-string frontendConfig.data.REACT_APP_BASE_URL=%FRONTEND_API_URL% ^
                        --wait ^
                        --timeout 5m

                    if errorlevel 1 exit /b 1

                    echo SUCCESS: Helm deployment completed
                '''
            }
        }

        // ==========================================
        // 13. VERIFY KUBERNETES DEPLOYMENTS
        // ==========================================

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

                    echo ===== CHECKING FRONTEND API URL =====

                    kubectl exec -n frontend deployment/frontend -- sh -c "grep -R -l 'http://api.securepipeline.local' /usr/share/nginx/html/static/js"

                    if errorlevel 1 (
                        echo ERROR: Correct backend API URL not found in deployed frontend bundle.
                        exit /b 1
                    )

                    echo SUCCESS: Correct backend API URL found in frontend bundle.

                    echo ===== CHECKING PODS =====

                    kubectl get pods -n frontend
                    kubectl get pods -n backend
                    kubectl get pods -n database

                    echo SUCCESS: All deployments verified
                '''
            }
        }
    }

    // ==========================================
    // POST BUILD ACTIONS
    // ==========================================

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
